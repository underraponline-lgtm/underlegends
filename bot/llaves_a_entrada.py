# -*- coding: utf-8 -*-
"""DE LA LLAVE DETECTADA EN DISCORD A LAS FILAS DE `Entrada`.

    python bot/llaves_a_entrada.py            que escribiria, sin tocar nada
    python bot/llaves_a_entrada.py --aplicar  lo escribe
    python bot/llaves_a_entrada.py --auto     el self-check

Es el eslabon que faltaba de la cadena:

    Discord ──> [ESTE] ──> Entrada ──> procesar_entrada ──> Resultados/1v1

`bot/escuchar.py` detecta y resuelve; este traduce a las nueve columnas
que `sheet/motor.py` ya sabe leer y las deja en la hoja.

🔴 UNA BATALLA DE TRES O MAS **NO ENTRA EN EL FORMATO**, Y NO SE FUERZA.

`Entrada` tiene `ladoA` y `ladoB`, y una coma dentro de un lado significa
**equipo**. Asi que la tentacion es escribir un 3-way como `A` vs `B,C`
— y eso calcula mal, en silencio. `motor.sumar()`:

    cuota = pts // len(ms) if len(ms) > 1 else pts

Los puntos **se dividen** entre los miembros. B y C se llevarian la mitad
cada uno de lo que vale llegar a cuartos, cuando cada uno llego a cuartos
por su cuenta.

Medido sobre 507 batallas reales: **351 son de dos** (69 %) y **156 son
de tres o mas** (81 de 3, 59 de 4, 15 de 5, 4 de 6+). O sea que forzarlo
dejaria mal casi un tercio de los puntos, sin un error que mirar.

⚠️ **Partirlo en pares tampoco sirve.** `A vs B vs C` como dos filas
—`A vs B` y `A vs C`— da los puntos bien, pero inventa **dos duelos 1v1
que nunca pasaron**, y la regla de Dlx es que los duelos cuentan *sólo*
cuando el formato es 1v1.

Asi que las de tres o mas van a `Pendientes` con el motivo. Que el
formato no sepa expresarlas es una decision de formato, no algo que este
script deba resolver adivinando.

⚠️ **Y NO SE ESCRIBE UNA BATALLA SIN GANADOR.** `motor._perdedor()`
devuelve `None` si el ganador no coincide con ningun lado, y esa batalla
no reparte puntos. Mejor que quede en `Pendientes`, donde alguien la ve,
que en `Entrada` haciendo bulto.

COMO SE IDENTIFICA UN EVENTO: POR EL PLANTEL
---------------------------------------------
Dlx: *«a veces eliminan las llaves x error pero lo vuelven a poner, y eso
seria otro mensaje ID»*. Por eso la clave **no** es el ID del mensaje.

Medido sobre **8.515 pares** de llaves reales: **ninguno** comparte el
60 % de su gente, y el parecido promedio es **0,03**. Dos eventos
distintos casi no comparten competidores, asi que el plantel de la
primera ronda es una huella limpia que sobrevive a que se republique.

⚠️ **EL TITULO NO SIRVE DE CLAVE, aunque el 80 % lo tenga**: se reutiliza.
`llave1` aparece en 6 mensajes repartidos en 28 dias, `rrpitolachaleco`
en 44, y uno se llama literalmente `nombre`. Se usa para *nombrar* el
evento, nunca para decidir si dos llaves son la misma.
"""
import collections
import datetime
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
sys.path.insert(0, os.path.join(BASE, 'sheet'))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import escuchar as E                                     # noqa: E402
import nombres as NB                                     # noqa: E402  las reglas de grafía, las mismas del lector de ligas
from comun import temporada as TEMP                      # noqa: E402

# ⚠️ Por debajo de esto el plantel no identifica nada: una final suelta
# son dos personas y cualquier par de finales se parece. Medido: el
# mensaje `llave1` son 6 posteos de solo FINAL/SEMIFINALES.
MIN_PLANTEL = 4
# el corte de «es el mismo evento». El promedio entre eventos distintos
# es 0,03, asi que 0,6 tiene tres ordenes de margen.
IGUAL = 0.6


def _puerta(fuera=None, solo_temp=None):
    """🤝 Lo que mira la puerta de `no_suman()`: `(fuera, solo_temp, minimo, desde)`. `fuera` son los guilds que no suman
    (`suma` apagado), `solo_temp` los que suman sólo a la Temporada (sin `competitivo`) y `minimo` la gente que éstos
    piden. Vive aparte porque `para_ver()` tiene que decir POR QUÉ no sumó una llave, y eso lo dice esta misma puerta,
    no una copia de la regla (punto 35 de la auditoría de los lectores, 19/11/2026)."""
    if fuera is None:
        try:
            import tiers as _TI
            fuera = _TI.guilds_sin('suma', contar=True)
        except Exception:                                # noqa: BLE001
            fuera = set()
    if solo_temp is None:
        try:
            import tiers as _TI
            solo_temp, minimo, desde = _TI.guilds_sin('competitivo', contar=True), _TI.MIN_SOLO_TEMPORADA, _TI.SOLO_TEMPORADA_DESDE
        except Exception:                                # noqa: BLE001
            solo_temp, minimo, desde = set(), 8, ''
    else:
        minimo, desde = 8, ''
    return fuera, solo_temp, minimo, desde


def _pausas():
    """🚪 `{guild: tramos}` de los que están o estuvieron en Tier 4 (`tiers.guilds_en_pausa()`)."""
    try:
        import tiers as _TI
        return _TI.guilds_en_pausa()
    except Exception:                                    # noqa: BLE001
        return {}


def en_pausa(hallazgos, pausas=None):
    """🚪 Los `id()` de las llaves de eventos que EMPEZARON mientras su servidor estaba en Tier 4 (26/12/2026). Por evento y
    no por mensaje: el que arrancó antes de bajar suma entero, aunque su final se publique después; y el que arrancó en
    Tier 4 no suma, tampoco cuando el servidor vuelve. Sin nadie que haya pasado por Tier 4, no se agrupa nada."""
    pausas = _pausas() if pausas is None else pausas
    out = set()
    if not pausas:
        return out
    import tiers as _TI
    for g in sorted({str(h.get('guild') or '') for h in hallazgos} & set(pausas)):
        for grupo in agrupar([h for h in hallazgos if str(h.get('guild') or '') == g]):
            if _TI.en_tramos(pausas[g], min(str(h.get('cuando') or '') for h in grupo['llaves'])):
                out |= {id(h) for h in grupo['llaves']}
    return out


def no_suman(hallazgos, fuera=None, solo_temp=None, pausas=None):
    """🤝 `(los que suman, los que no)`: las llaves de un servidor que no suma al ranking (Tier 2 y 3, o `suma` apagado
    en el Dashboard: `tiers.guilds_sin('suma')`) se leen y se siguen en vivo, pero NO entran a `Entrada` (Dlx,
    20/10/2026: «tier 2 y 3 no cuentan para el ranking»). Es la única puerta: lo que no pasa por acá no llega al ranking.
    Sin poder leer los niveles, no entra ninguna de las que ya se sabía que no suman: la lista de antes."""
    fuera, solo_temp, minimo, desde = _puerta(fuera, solo_temp)
    si, no = [], []
    dormidas = en_pausa(hallazgos, pausas)
    for h in hallazgos:
        (no if str(h.get('guild') or '') in fuera or id(h) in dormidas else si).append(h)
    # 🏆 LOS QUE SUMAN SÓLO A LA TEMPORADA (T2 y T3 desde el 26/10/2026, `tiers.PRESET`) PIDEN 8 PARTICIPANTES: un evento
    # chico no entra. Se cuenta por EVENTO y no por mensaje —una llave se postea por rondas, y la de la final sola son
    # dos nombres—: las llaves del servidor se agrupan como el resto (`agrupar()`) y cuenta el plantel del grupo
    # (y un corte propio de fecha si `tiers.SOLO_TEMPORADA_DESDE` lo tiene; hoy no: cuentan desde el arranque de la T1)
    chicas = {id(h) for h in si if str(h.get('guild') or '') in solo_temp and str(h.get('cuando') or '') < desde}
    for g in set(str(h.get('guild') or '') for h in si) & set(solo_temp):
        for grupo in agrupar([h for h in si if str(h.get('guild') or '') == g]):
            # 🖼️ el plantel sin las imágenes viejas, que traen lo que la IA leyó mal, y en «chicas» TODAS las llaves del
            # grupo: si no, la imagen vieja de un evento chico sumaba sola (20/11/2026, `sin_imagenes_viejas()`)
            if len(sin_imagenes_viejas(grupo)['plantel']) < minimo:
                chicas |= {id(h) for h in grupo['llaves']}
    if chicas:
        no += [h for h in si if id(h) in chicas]
        si = [h for h in si if id(h) not in chicas]
    return si, no


#: 👀 las llaves de los servidores que no suman, sólo para VERLAS en la página (ver `para_ver()`)
SIN_SUMAR = os.path.join(BASE, 'datos', 'llaves_sin_sumar.json')
#: su número en la página: lejos de los de la Liga (#400…) y entero en JavaScript (un ID de Discord no lo es)
BASE_N = 10 ** 8


def para_ver(sin_sumar, aplicar=False, fuera=None, solo_temp=None, pausas=None):
    """👀 Las llaves de los servidores que no suman, armadas como las de `datos/llaves_t1.json` pero en
    `datos/llaves_sin_sumar.json`, que lee SÓLO la página (`subir_web.py`: el calendario y «Ver llave»).

    Dlx, 20/10/2026: *«las llaves tienen que estar ahí. Simplemente no cuentan para el ranking»*, y a si cuentan para
    algo más, *«No cuenta para nada»*. Por eso NO van a `llaves_t1.json`: de ahí leen las Misiones, el Pase, el Most
    Wanted, las insignias, los multiplicadores y los MES AWARDS. El motor sólo arma la tabla —quién llegó a dónde— y los
    puntos van en 0, así ni la página dice que alguien sumó.

    Cada registro lleva además su gente y, si no sumó por eso, el mínimo que no alcanzó (`con_personas()`).

    🚪 Las que empezaron con su servidor en Tier 4 se guardan igual, con `pausa`: la página no las muestra mientras siga
    ahí (`subir_web.py`).

    Lo de cada corrida reemplaza a lo anterior, salvo las que Discord ya no muestra: ésas se quedan."""
    import motor
    import llaves_web as LW
    fuera, solo_temp, minimo, _desde = _puerta(fuera, solo_temp)
    dormidas = en_pausa(sin_sumar, pausas)

    def _pide(guild):
        # 👥 lo que la puerta pide a ese servidor: el mínimo si suma sólo a la Temporada, nada si no suma o suma entero
        g = str(guild or '')
        return minimo if g in solo_temp and g not in fuera else 0
    mods = {'walkin': {0: 0.0, 1: 0.0, 2: 0.0, 3: 0.0}, 'revivido': 0.0, 'invitado': 0.0}
    try:
        # la copia de `Config` alcanza: los puntos van en 0, la tabla sólo dice quién llegó a dónde
        tab = motor.tablas_guardadas()[0]
    except Exception:                                    # noqa: BLE001
        tab = None
    try:
        with io.open(SIN_SUMAR, encoding='utf-8') as f:
            viejo = json.load(f) or {}
    except (OSError, ValueError):
        viejo = {}
    regs = {k: v for k, v in viejo.items() if not k.startswith('_')}
    nuevas, hechas = 0, set()
    grupos = agrupar(sin_sumar)
    # 🔑 SIN TÍTULO, EL NOMBRE DE SU ANUNCIO, como en el camino de las que suman (`nombre_por_anuncio()`). Primero los
    # anuncios que ya tienen su llave por el nombre: dos llaves no se llevan el mismo
    guardados, anuncios = _nombres_guardados(), _anuncios()
    tomados = {str(x.get('anuncio') or '') for x in guardados.values()}
    for g in grupos:
        if g['llaves'] and nombre_de(g) != '(sin titulo)':
            try:
                _d = datetime.date.fromisoformat(LW.fecha_iso(fecha_de(g)))
            except ValueError:
                continue
            _a = LW.anuncio_de(nombre_de(g), codigo_servidor(g['llaves'][0].get('guild'))[0], _d, anuncios)
            if _a:
                tomados.add(str(_a.get('msg_id') or ''))
    for g in grupos:
        h0 = g['llaves'][0]
        try:
            nom, fec = nombre_de(g), fecha_de(g)
            if nom == '(sin titulo)' and not h0.get('_chico'):
                nom = nombre_por_anuncio(g, guardados, anuncios, tomados) or nom
            sv = codigo_servidor(h0.get('guild'))[0] or ''
            filas = []
            # 🖼️ las filas, de la imagen más nueva; el nombre y la fecha, de todas (`sin_imagenes_viejas()`)
            for h in sin_imagenes_viejas(g)['llaves']:
                f_h, d_h, _s_h = filas_de(h, nom, fec)
                # ❤️ la batalla de un 5 vidas que quedó sin ganador va al tablero, en su lugar (ver `vidas_con_dudas()`)
                filas += vidas_con_dudas(f_h, d_h) if h.get('vidas') else f_h
            if not filas or nom == '(sin titulo)':
                continue
            n = BASE_N + int(h0['msg_id']) % BASE_N
            ev = motor.procesar(filas, n, fec, sv, tab=tab, mods=mods)
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ la llave sin sumar de %s no se pudo armar (%s)' % (h0.get('servidor') or '?', str(e)[:70]))
            continue
        ev['nombre'] = nom
        links = ['https://discord.com/channels/%s/%s/%s' % (h.get('guild'), h.get('canal_id'), h.get('msg_id'))
                 for h in g['llaves'] if h.get('msg_id') and h.get('canal_id')]
        r = sin_batallas_repetidas(dict(LW.armar(ev, links, pendientes=[]), ns=1))
        if any(id(h) in dormidas for h in g['llaves']):
            r['pausa'] = 1
        # los puntos del motor ordenan la tabla (el campeón primero) y después se borran: no sumó nada
        r['tabla'] = [[q, pos, 0] for q, pos, _p in r.get('tabla') or []]
        # ❤️ UN 5 VIDAS SIN TERMINAR NO TIENE PODIO (punto 34 de la auditoría de los lectores, 19/11/2026): ver
        # `vidas_sin_terminar()`. Y sus avisos `VIDAS:` del motor se dicen acá: en el camino que suma van a Pendientes, y
        # en éste se perdían (lo que no suma no le pregunta nada a Dlx: «No cuenta para nada»)
        r, sin_t = vidas_sin_terminar(r)
        # 👥 LA GENTE QUE CONTÓ LA PUERTA, no el formato (punto 35): el plantel del grupo, que es lo que mide `no_suman()`.
        # ⚠️ Un 5 vidas de #veredictos no trae texto y su plantel da 0: ahí, la gente de sus batallas (`personas_de()`).
        # Y ésa NO es lo que contó la puerta (revisión del 20/11/2026): para `no_suman()` ese 5 vidas tiene plantel 0, así
        # que en un servidor que suma sólo a la Temporada no suma nunca, tenga la gente que tenga (5 VIDAS 18:53, LKR
        # 13/11: plantel 0 en la puerta y 7 en el tablero). Hoy no hace daño —tuvieron 7 y 6, y «pide 8» es cierto—;
        # que la puerta los cuente es otro punto, porque mueve puntos
        r = con_personas(r, len(g['plantel']) or None, _pide(h0.get('guild')))
        if any(h.get('vidas') for h in g['llaves']):
            # (una vez cada uno: «pelea después de perder» sale en cada batalla de más)
            avs = list(dict.fromkeys(a for a in ev.get('avisos') or () if str(a).startswith('VIDAS:')
                                     and not (sin_t and 'terminan' in str(a))))
            if sin_t:
                print('   ❤️ %s (%s · %s): sin terminar, %d en pie%s: el tablero, sin podio'
                      % (nom, sv, fec, sin_t['en_pie'], ' y %d batalla(s) sin ganador' % sin_t['sin_ganador']
                         if sin_t['sin_ganador'] else ''))
            for a in avs:
                print('   ❤️ %s (%s · %s): %s' % (nom, sv, fec, a))
        if regs.get(str(n)) != r:
            nuevas += 1
        regs[str(n)] = r
        hechas.add(str(n))
    # ❤️ y los que ya estaban guardados y esta corrida no volvió a armar —Discord ya no los muestra, o #veredictos los
    # olvidó—: se quedan (ver arriba), y con el podio que se les inventó si no se les saca acá
    for k in [k for k in regs if k not in hechas]:
        r, sin_t = vidas_sin_terminar(sin_batallas_repetidas(regs[k]))
        if sin_t and r != regs[k]:
            print('   ❤️ %s (%s · %s): guardado con podio y sin terminar, %d en pie: el tablero, sin podio'
                  % (r.get('nombre'), r.get('sv'), r.get('fecha'), sin_t['en_pie']))
        # 👥 y su gente, si se guardó antes de que la llevara (punto 35): contada en el registro —ya no hay plantel—, con
        # el guild de su link, y SÓLO SI CUADRA CON EL FORMATO (`personas_que_cuadran()`, revisión del 20/11/2026): sin
        # plantel se contaba de menos y quedaba así para siempre. La que ya la tiene se queda con la suya: es la gente del
        # registro, contada con los tiers del día en que se marcó (⚠️ `pide` no se vuelve a mirar si el servidor cambia
        # de tier)
        if 'personas' not in r:
            _pz = personas_que_cuadran(r)
            if _pz is not None:
                r = con_personas(r, _pz, _pide(_guild_de(r)))
        if r != regs[k]:
            regs[k] = r
            nuevas += 1
    print('   👀 %d llave(s) de servidores que no suman, para verlas en la página (%d nueva(s) o cambiada(s))'
          % (len(regs), nuevas))
    if aplicar and nuevas:
        d = {'_leeme': 'Las llaves de los servidores que no suman al ranking (Tier 2 y 3), SÓLO para verlas en la página: '
                       'el calendario y «Ver llave». Lo escribe bot/llaves_a_entrada.py (`para_ver()`) y lo lee '
                       'bot/subir_web.py. No las lee nada más: ni el ranking, ni las Misiones, ni el Pase, ni el Most '
                       'Wanted (Dlx, 20/10/2026: «No cuenta para nada»). Los puntos van en 0.'}
        d.update(regs)
        with io.open(SIN_SUMAR, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    return regs


#: ❤️ el «lugar» de quien todavía tiene vidas en un 5 vidas sin terminar (`vidas_sin_terminar()`): no es un puesto, y es
#: la palabra que ya usa el tablero de la página (`Vidas` en web/src/llave.jsx: «en pie» / «cayó en la batalla N»)
EN_PIE = 'En pie'
_VIDAS_R = re.compile(r'^(\d+)\s*vidas?$', re.I)


def vidas_con_dudas(filas, dudas):
    """❤️ Las filas de un 5 vidas con las batallas que quedaron SIN GANADOR, en su lugar y con el ganador vacío. Sólo
    para la página (`para_ver()`): el motor no le saca una vida a nadie por ellas (`motor.lugares_vidas()`), y el
    tablero las muestra como «Sin ganador: no le sacó vida a nadie».

    🔴 LKR, 13/11/2026 (msg 1570949682635481330): la batalla 23, TOKIO vs PLAYER, no tuvo un solo voto en texto.
    `filas_vidas()` la manda a ✅ Decidir como duda, y `para_ver()` se quedaba sólo con las filas (`filas_de(...)[0]`):
    la batalla desaparecía sin aviso, y era la que decía que el evento seguía. En el camino que suma esa misma duda
    congela el evento entero hasta que alguien la conteste; acá —«No cuenta para nada»— no se pregunta, se muestra.

    ⚠️ La réplica empatada no es una duda (la decide la de después) y sigue afuera, como en el camino que suma."""
    extra = []
    for d in dudas or ():
        m = re.search(r'batalla (\d+)$', str(d[1] if len(d) > 1 else ''))
        lados = list(d[4]) if len(d) > 4 and d[4] else []
        if not m or len(lados) != 2 or not filas:
            continue
        extra.append(dict(filas[0], ladoA=lados[0], ladoB=lados[1], ganador='',
                          notas='batalla %s · sin ganador: %s' % (m.group(1), d[3] if len(d) > 3 else '')))
    if not extra:
        return filas

    def _n(f):
        m = re.match(r'batalla (\d+)', str(f.get('notas') or ''))
        return int(m.group(1)) if m else 0
    return sorted(list(filas) + extra, key=_n)


def sin_batallas_repetidas(r):
    """👯 El registro con cada batalla una sola vez por ronda. Pura.

    La llave publicada en dos mensajes se junta en un grupo y cada batalla de la ronda que se repite quedaba dos veces en
    «Ver llave» (6 de las 121 que no suman, 31/12/2026: «Cuartos» con ocho batallas que eran cuatro). Sólo se saca la
    IDÉNTICA, con su ganador y su nota: las revanchas de un 5 vidas llevan «batalla N» en la nota y se quedan todas."""
    rs, cambio = [], False
    for R in (r or {}).get('rondas') or []:
        bs = []
        for b in R.get('b') or []:
            if b in bs:
                cambio = True
            else:
                bs.append(b)
        rs.append(dict(R, b=bs))
    return dict(r, rondas=rs) if cambio else r


def vidas_sin_terminar(r):
    """❤️ `(registro, info)`: el registro de un 5 vidas que no terminó, con su tabla sin podio. `info` es `None` si
    terminó o si no es de vidas (y el registro vuelve igual); si no, `{'en_pie', 'cayeron', 'sin_ganador', 'vidas'}`.

    🔴 EL PODIO INVENTADO (punto 34 de la auditoría de los lectores, 19/11/2026). `motor.lugares_vidas()` ordena a los
    que terminan en pie por las vidas que les quedan, y los que tienen las mismas empatan: es la regla de Dlx para un 5
    vidas CORTADO que suma (28/09/2026, «A y b»), y ahí se carga después de 45 minutos y él lo confirma en ✅ Decidir
    («❤️ Vidas»). Lo que no suma no pasa por ✅ Decidir, así que ese orden salía publicado como si fuera el resultado:
      · LKR 13/11 (msg 1570949682635481330): 23 batallas, 7 raperos, sólo 2 se quedaron sin vidas, y la página ponía a
        Lastima y a Shadow como «Campeón» —una derrota cada uno—, y al perfil de los dos les sumaba un título.
      · LKR 18/11 (msg 1572796666162057348): 13 batallas, 6 raperos, nadie perdió más de 3 vidas, y Hedorah salía
        campeón con LAST, Liam y Mathhias de subcampeones.
    Sin terminar, quien sigue con vidas va como «En pie» (`EN_PIE`), sin lugar, y quien ya las perdió conserva el suyo:
    ése sí se sabe —el primero en caer es el último—. La tabla va en el orden del tablero: los en pie, de menos vidas
    perdidas a más, y después los que cayeron, del último en caer al primero (antes, a igual puesto, por el nombre:
    Calíz, que cayó en la 21, salía antes que LAST, en pie). Y el registro lleva `sin_terminar`.

    ⚠️ TERMINÓ es lo que `escuchar._vidas_de_tanda()` llama `terminada` —todos menos uno sin vidas—, pero contado sobre
    el REGISTRO (los nombres que ya resolvió el motor) y no sobre el hallazgo: así sirve también para lo que ya estaba
    guardado y esta corrida no vuelve a armar.

    🔴 UNA BATALLA SIN GANADOR NO SACA AL CAMPEÓN (revisión del 20/11/2026). Decía que tampoco dejaba terminar, y hacía
    lo contrario de lo que quería: con todos menos uno sin vidas, el que sigue en pie pasaba a «En pie» y los que cayeron
    se quedaban con Subcampeón, Tercero… —una tabla con subcampeón y sin campeón—. Lo que una batalla sin ganador puede
    mover es el orden de los que cayeron, no al campeón: él sólo caería si la perdió teniendo ya todas menos una vida
    perdida, y ése es el único caso en que no terminó. Hoy no hay ninguno real (de las 49 llaves que no suman, los únicos
    5 vidas son los dos de LKR).

    ⚠️ EL LUGAR DE QUIEN CAYÓ NO ES TAN SEGURO SI EL MOTOR AVISA QUE PELEÓ DESPUÉS (`VIDAS:` en el log de la corrida). El
    13/11, Rbk pierde su quinta vida en la 16 y después gana la 19 y pierde la 20; y la 10 y la 11 son Tokio contra Rbk
    seguidas, las dos 1–0, con forma de una réplica leída como dos batallas. Si la 10 fue réplica, Rbk cayó en la 20 y no
    en la 16. Hoy no cambia nada a la vista —Rbk 7.º y Calíz 6.º, los dos «Cuartos»—, pero el lugar se da por el conteo.

    ⚠️ NO TOCA `datos/llaves_t1.json`: un 5 vidas que suma y se cortó lo ordena la regla de Dlx, con su confirmación."""
    rs = [R for R in (r or {}).get('rondas') or [] if R.get('b')]
    m = _VIDAS_R.match(str(rs[0].get('r') or '').strip()) if len(rs) == 1 else None
    if not m or not int(m.group(1)):
        return r, None
    N = int(m.group(1))
    perd, cae, sin_g, en_sin_g = {}, {}, 0, set()
    for i, b in enumerate(rs[0]['b'], 1):
        lados = [x for x in (b[0] if b else None) or [] if x]
        g = (b[1] if len(b) > 1 else '') or ''
        for x in lados:
            perd.setdefault(E.norm(x), 0)
        if not g:
            if 'réplica' not in str(b[2] if len(b) > 2 else ''):
                sin_g += 1
                # quién estaba en ella: ver abajo
                en_sin_g |= {E.norm(x) for x in lados}
            continue
        p = [x for x in lados if E.norm(x) != E.norm(g)]
        if len(lados) != 2 or len(p) != 1:
            continue
        k = E.norm(p[0])
        perd[k] += 1
        if perd[k] == N:
            cae[k] = i
    # 🔴 terminó: todos menos uno sin vidas. Una batalla sin ganador sólo lo impide si el que queda en pie la peleó y
    # termina con todas menos una perdidas: si la perdió, cayó él también. Ver arriba
    if len(perd) > 1 and len(cae) == len(perd) - 1 \
            and not any(k in en_sin_g and perd[k] == N - 1 for k in perd if k not in cae):
        return r, None
    tabla = list(r.get('tabla') or [])
    pos = {id(t): i for i, t in enumerate(tabla)}
    en_pie = sorted((t for t in tabla if E.norm(t[0]) not in cae),
                    key=lambda t: (perd.get(E.norm(t[0]), 0), pos[id(t)]))
    fuera = sorted((t for t in tabla if E.norm(t[0]) in cae), key=lambda t: (-cae[E.norm(t[0])], pos[id(t)]))
    nueva = [[t[0], EN_PIE] + list(t[2:]) for t in en_pie] + [list(t) for t in fuera]
    return dict(r, tabla=nueva, sin_terminar=1), {'en_pie': len(en_pie), 'cayeron': len(fuera),
                                                  'sin_ganador': sin_g, 'vidas': N}


def personas_de(r):
    """👥 La gente distinta de un registro ya armado (`llaves_web.armar()`), normalizada: los lados de sus batallas —con
    los equipos partidos: «Habraham 🇭🇳, Raizer» son dos—, la fase de una nave de funa y la tabla. Es lo que se puede
    contar cuando ya no hay plantel: lo guardado que la corrida no vuelve a leer, y el 5 vidas de #veredictos, que no trae
    texto (`con_personas()`)."""
    out = set()
    for R in (r or {}).get('rondas') or []:
        for b in R.get('b') or []:
            for x in (b[0] if b else None) or []:
                for p in str(x or '').split(','):
                    if E.norm(p):
                        out.add(E.norm(p))
    for f in list((r or {}).get('funa') or []) + list((r or {}).get('tabla') or []):
        if f and E.norm(f[0]):
            out.add(E.norm(f[0]))
    return out


def con_personas(r, personas=None, pide=0):
    """👥 El registro de una llave que no suma con `personas` —la gente distinta— y `pide` —el mínimo que no alcanzó, si
    es por eso que no sumó—. Sin `personas`, las cuenta en el registro (`personas_de()`).

    🔴 «10 RAPEROS · NO SUMA» CON 7 (punto 35 de la auditoría de los lectores, 19/11/2026). La página ponía
    `participantes`, que es el FORMATO: el que revive ocupa dos lugares y el equipo con un solo nombre cuenta por dos,
    porque eso elige la escala (Dlx, 28/09/2026, por la COMPE DEL VACILE: *«en sí el formato es de 16»*). Pero la
    puerta de un Tier 3 (`no_suman()`) cuenta GENTE —el plantel del evento— contra `tiers.MIN_SOLO_TEMPORADA`, y el
    Dashboard le dice al socio que sus eventos de 8 o más suman. Así que DISOBEY (CEU, 25/09, msg 1553149282754760759)
    decía «10 raperos · No suma al ranking» con 7 personas —LAST, Telmex y Krish juegan dos veces en cuartos—, y YYY891
    (CEU, 24/09, msg 1552719256368578631) «9» con 7: 13 llaves que no suman mostraban 8 o más.
    ⚠️ `participantes` NO SE TOCA: es la escala del motor (`motor.escala_de()`), la regla de Dlx del 28/09. Esto es un
    campo aparte, sólo para la página: «7 raperos · No suma: pide 8».
    ⚠️ `pide` sólo si de verdad no llegó: con la gente del mínimo para arriba no sumó por otra cosa (el servidor no
    sumaba cuando se leyó, como la RAP SIN GROSERIAS 1 de FDS del 11/10, con 8), y la página no puede decir «pide 8».
    Y nunca en un servidor que no suma entero (`suma` apagado): ahí dice «No suma al ranking», como antes."""
    if personas is None:
        personas = len(personas_de(r))
    out = dict(r or {}, personas=int(personas))
    out.pop('pide', None)
    if pide and personas < pide:
        out['pide'] = int(pide)
    return out


def personas_que_cuadran(r):
    """👥 La gente de un registro guardado SIN plantel —lo que la corrida no vuelve a leer—, sólo si cuadra con su
    formato: la gente distinta (`personas_de()`) más los que se repiten en la primera ronda (el que revive, el que
    vuelve a jugar en un triple; una batalla repetida se cuenta una vez) tiene que dar `participantes`. Si no, `None`:
    la página sigue con `participantes` y «No suma al ranking», como antes, y la corrida siguiente lo vuelve a mirar.

    🔴 SIN PLANTEL SE CONTABA DE MENOS, Y QUEDABA PARA SIEMPRE (revisión del 20/11/2026). `llaves_web.armar()` deja
    afuera las batallas sin ganador, y al segundo que pasa de un triple no lo trae ninguna fila. Medido sobre las 7
    llaves que se releen, donde hay con qué comparar: en 2 el registro da menos que la puerta (INICIO 6 contra 7,
    SUPREMACIA 1 4 contra 6). En lo que se ve: A NOBITA LE ESTAN PEGANDO (CEU 26/09, msg 1553344945312497667), con una
    sola semifinal guardada, pasaba de «5 raperos» a «2 raperos · No suma: pide 8»; RED BULL REGIONAL CHILE ED.1 (CEU
    26/09) de 8 a 7, con pipaso sin su batalla de cuartos —si fueron 8, sumaba con la regla del 26/10—; GORROCOPTERO
    de 10 a 5, Unidos por doraemon de 5 a 4. De las 15 guardadas que se ven cuadran 9 —DISOBEY 7+3=10, YYY891 7+2=9,
    TIRAR MORBO 7+2=9— y ésas conservan el arreglo.

    ⚠️ Un 5 vidas va aparte: su `participantes` ya es la gente (`V['n']` del motor), y en su única ronda todos se
    repiten."""
    rs = [R for R in (r or {}).get('rondas') or [] if R.get('b')]
    part = int((r or {}).get('participantes') or 0)
    gente = personas_de(r)
    if len(rs) == 1 and _VIDAS_R.match(str(rs[0].get('r') or '').strip()):
        return part or len(gente) or None
    if not rs or not part:
        return None
    vistas, veces = set(), {}
    for b in rs[0]['b']:
        lados = tuple(sorted({E.norm(p) for x in (b[0] if b else None) or [] for p in str(x or '').split(',')
                              if E.norm(p)}))
        if not lados or lados in vistas:
            continue
        vistas.add(lados)
        for x in lados:
            veces[x] = veces.get(x, 0) + 1
    return len(gente) if len(gente) + sum(v - 1 for v in veces.values()) == part else None


def _guild_de(r):
    """El guild de un registro guardado, de su link de Discord (`https://discord.com/channels/<guild>/<canal>/<msg>`)."""
    for l in (r or {}).get('links') or []:
        m = re.search(r'/channels/(\d+)/', str(l))
        if m:
            return m.group(1)
    return ''


def nombre_por_anuncio(g, guardados=None, anuncios=None, tomados=None):
    """El nombre de una llave SIN título de un servidor que no suma: el que ya se le dio (`NOMBRES`) o el de su anuncio
    (`anuncio_de_llave()`: por la hora y, si hay dos, por la misma cuenta), o `None`. El anuncio queda en `tomados`.

    🔴 ESTACION FANTASMAL (FMS Ceuta, 21/10/2026): anuncio a las 15:59, llave sin título a las 16:02, siete personas.
    Con menos de 8 un Tier 3 no suma, y `para_ver()` saltaba toda llave «(sin titulo)»: el calendario mostraba el
    anuncio sin llave. En el camino de las que suman ya se nombraba así desde el 03/10; en éste faltaba."""
    guardados = _nombres_guardados() if guardados is None else guardados
    ya = next((guardados[str(h.get('msg_id'))] for h in g.get('llaves') or []
               if str(h.get('msg_id') or '') in guardados), None)
    if ya and (ya.get('nombre') or '').strip():
        return ya['nombre'].strip()
    a, _ = anuncio_de_llave(g, anuncios, () if tomados is None else tomados)
    if not a or not (a.get('nombre') or '').strip():
        return None
    if tomados is not None:
        tomados.add(str(a.get('msg_id') or ''))
    return a['nombre'].strip()


def _ddmm(iso):
    """`2026-09-21T05:31:00+00:00` -> `21/09`, que es como lo escribe la hoja.

    ⚠️ LA FECHA DEL EVENTO ES LA DE PUBLICACION, no la de la ultima
    edicion. El 96 % de las llaves se edita despues —a veces dias— y el
    evento se jugo cuando se publico, no cuando el organizador termino de
    cargar el campeon.

    🔴 EN HORA DEL ESTE, NO EN UTC. Discord da el instante en UTC y esto
    lo cortaba ahí, así que un evento de las 10:25 PM ET del 23/09 quedaba
    del 24/09 (CARABOBO NO SE RINDE VOL.1, auditoría del 25/09/2026). Y la
    fecha no es sólo lo que se lee: es la mitad de la IDENTIDAD del evento
    —`procesar_entrada.numeros_por_evento()`— y lo que ordena la racha.
    """
    if not iso:
        return ''
    try:
        t = datetime.datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    except (ValueError, TypeError):
        return ''
    if t.tzinfo is None:
        t = t.replace(tzinfo=datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        et = ZoneInfo('America/New_York')
    except Exception:                                    # noqa: BLE001
        et = datetime.timezone(datetime.timedelta(hours=-4))
    return t.astimezone(et).strftime('%d/%m')


def de_esta_temporada(hallazgos):
    """(las de esta temporada, cuántas quedaron afuera).

    🔴 SIN ESTE CORTE EL RESET SE DESHACE SOLO. Los canales de llaves
    siguen teniendo las **25 llaves de la pre-temporada** y el lector
    las detecta igual de bien que a una nueva: el día que esto empiece
    a escribir, esas 25 entran a `Entrada`, se procesan y repueblan las
    hojas que se acaban de vaciar. No falla — funciona perfecto y deja
    la T1 arrancando con los datos que se borraron a propósito.

    ⚠️ LO QUE QUEDA AFUERA SE CUENTA Y SE DICE. Un filtro que descarta
    en silencio es indistinguible de un lector que dejó de encontrar
    nada, y ese es justo el modo de falla que este repo documenta una y
    otra vez.

    ⚠️ Y SIN FECHA **NO** ENTRA. Un mensaje sin `timestamp` no se puede
    ubicar en ninguna temporada; darle el beneficio de la duda es
    exactamente cómo una llave de la pre se cuela.
    """
    de_ahora, fuera = [], 0
    for h in hallazgos:
        cuando = (h.get('cuando') or '').strip()
        if cuando and cuando >= TEMP.INICIO:
            de_ahora.append(h)
        else:
            fuera += 1
    return de_ahora, fuera


_IDS = [None]


_INSC = [None]


#: la palabra que une a los dos de una pareja: «y», «e», «x», «ft». Suelta, con un espacio después: «yinn», «xx» o
#: «ezee» son nombres, no conectores
_CONECTOR_LETRA = '(?:[yYeExX]|[fF][tT]\\.?)'
#: una bandera con un nombre antes y otro después: ahí va un «+», y el conector que estaba se va (ver `con_mas()`)
_BANDERA_ENTRE = re.compile('([^\\s\U0001F1E6-\U0001F1FF]\\s*(?:[\U0001F1E6-\U0001F1FF]{2})+)'
                            '\\s+(?:' + _CONECTOR_LETRA + '\\s+|-\\s*)?(?=[^\\s\U0001F1E6-\U0001F1FF+&,/(])')


def con_mas(texto):
    """La inscripción de una pareja escrita con banderas, como equipo.

    🔴 «27 🇺🇸 Piyi 🇲🇽» (FFA, 28/09/2026) son DOS: la llave de la VOL 16 2VS2
    los escribe «[27 🇺🇸 + PIYI 🇲🇽]». Como candidato de la canonización sin
    «+», convertía al equipo en una persona. La bandera del final no separa
    («TEAM VENECIA 🇲🇦 🇻🇪», «Garxziiscity 🇦🇿🇲🇽 🇻🇪🇦🇷») ni la de adelante
    («🇦🇷 DELUXE»): sólo la que tiene un nombre a cada lado. Es la misma regla
    que `decidir._ENTRE_BANDERAS`.

    🔴 Y EL CONECTOR QUE YA ESTABA SE VA: si no, es el nombre del segundo. La cuenta de Geoka anotó «0223 🇧🇧 y Jahno
    🇧🇧» para TORNEO CLANDESTINO V.2 (#628, FFA, 12/11/2026) y esto lo dejaba «0223 🇧🇧 + y Jahno 🇧🇧». La llave
    escribe «[0223 🇺🇦 + Jahno 🇺🇦]», la canonización le ponía la inscripción por parecido, y así cobró cuartos
    (1.250) «y Jahno», una persona que no existe, que entró a la vitrina, a MW, a las misiones y a los debutantes —y
    ULAYA lo nombró como debutante en el chat de FFA—. Se come «y», «e», «x» y «ft» (sueltos, con espacio después)
    y el «-»: medido sobre las 4.000 inscripciones de `anuncios.json` del 20/11, cambian 18 textos y los 18 son
    conectores (10 de letra: «Ozu 🇺🇾 x Havo 🇺🇾», «Luz 🇨🇱 X GARXZII», «Yinn🇲🇦 ft xx🇮🇨 y tam🇻🇪»; 8 de guion:
    «yinn 🇨🇦 - mezu 🇨🇦», «okam🇨🇷 -sosa🇺🇾»). El de guion no hacía daño —`norm()` se come el guion— pero es el
    mismo conector. El «&» ya no recibía «+» y se queda: ya es un separador de equipo. «🆚» y «VS» tampoco se tocan:
    no son una pareja.

    ⚠️ ESTO NO DICE QUE «0223» SEA GEOKA. En la semi de esa llave el mismo equipo es «[Geoka 🇺🇦 + Jahno 🇺🇦]», y la
    cuenta de Geoka se anotó como «0223» unas 20 veces, pero quién es quién lo contesta Dlx (✅ Decidir, «¿"0223" es
    Geoka?»): hasta entonces «0223 🇧🇧» sigue cobrando aparte. Con el «y» fuera, «Jahno 🇧🇧» es melomaniaco, que ya
    cobra la semi, así que el «nadie siguió» de cuartos no le paga dos veces (`motor`: sólo cobra quien no tiene puesto).
    👯 Y LA «X» ENTRE DOS NOMBRES CON BANDERA, ANTES (DUO STYLE, DDS, 06/11/2026). La dupla se anotó «LSD 🇵🇪 X Jeixder
    🇵🇪» (27/10) y «Ozu 🇺🇾 x Havo 🇺🇾»: el «+» caía detrás de la primera bandera y la «X» quedaba pegada al segundo, así
    que el candidato era «LSD 🇵🇪 + X Jeixder 🇵🇪» y la llave, canonizada contra él, cargaba a alguien llamado «X Jeixder».
    Con una bandera por nombre, como mínimo (`escuchar._equipo_con_x()`): una «x» suelta puede ser parte de un nombre.
    """
    return _BANDERA_ENTRE.sub(r'\1 + ', E._equipo_con_x(str(texto or '')))


#: una mención en una inscripción, también la de un rol: la misma de `inscripciones._aka()`
_MENCION_INSC = re.compile(r'<@[&!]?\d+>')
#: la mención pegada a un «+», «&», «,» o «/», o a un «y», «e», «x» o «ft» suelto: es un integrante de una pareja, no
#: un adorno. «Akkamarru🇪🇸 y <@1385…>» (FFA, 25/10/2026) sin la mención quedaba «Akkamarru🇪🇸 + y»: el «y» de pareja
_MENCION_EN_EQUIPO = re.compile('\x00[\\s\U0001F1E6-\U0001F1FF]*(?:[+&,/]|\\s' + _CONECTOR_LETRA + '\\s)'
                                '|(?:[+&,/]|(?:^|\\s)' + _CONECTOR_LETRA + '\\s)[\\s\U0001F1E6-\U0001F1FF]*\x00')


def sin_mencion(texto):
    """La inscripción sin la mención de adelante: «<@1469…> Lizzenin 🇦🇷» -> «Lizzenin 🇦🇷».

    🔴 LA MENCIÓN NO ES EL NOMBRE, Y TAMPOCO ES QUIÉN ES. MULTIVERS VIDA O MUERTE (#658, LKR, 12/11/2026) le pagó la
    semifinal, 3.500, a «1469704413013737585 Lizzenin 🇦🇷»: la inscripción la escribió otra cuenta (@martinez4080)
    con una mención adelante, la canonización le ponía ese texto al «Lizzenin 🇦🇷» de la llave y `nombre_visible()`
    cambiaba la mención por el número. Y la mención tampoco identifica: esa cuenta no es la de nadie del padrón. Se
    saca, como ya hace `inscripciones._aka()`; el nombre que queda es el que se compara.

    ⚠️ PERO SI LA MENCIÓN ES UN INTEGRANTE, SE QUEDA. «<@1555…>🇪🇸+KRAVITZ🇨🇷» (FFA, 18/10/2026) es Zaik + Kravitz:
    sin la mención quedaba «🇪🇸+KRAVITZ🇨🇷», o sea UNO llamado Kravitz, y así es como el #595 le pagó a Zaik. Con la
    mención adentro, `escuchar.canonizador()` no se la da a un lado que no la trae.
    """
    t = str(texto or '')
    if not _MENCION_INSC.search(t):
        return t
    if _MENCION_EN_EQUIPO.search(_MENCION_INSC.sub('\x00', t)):
        return t
    return re.sub(r'\s+', ' ', _MENCION_INSC.sub(' ', t)).strip()


#: el «+» suelto de una inscripción: «+Kravitz🇨🇷», «vandu 🇨🇦 +» (FFA), «VR🇨🇴 +» (ACAD)
_SEP_SUELTO = re.compile(r'^[\s+&,/]+|[\s+&,/]+$')


def sin_separador_suelto(texto):
    """«vandu 🇨🇦 +» -> «vandu 🇨🇦»: el «+» de «me anoto», no un equipo cortado.

    🔴 COMO NOMBRE, ESE «+» TIRA LA BATALLA ENTERA. `sheet/equipos.integrantes()` lee un separador sin nadie al lado
    como un lado que vino cortado, y eso no se carga: va a Pendientes. Le toca al lado cuando es la inscripción que la
    canonización elige: sacada la pareja con la mención de Zaik (ver `sin_mencion()`), «+Kravitz🇨🇷» (FFA, 05/11) es la
    que queda para el Kravitz de JKWODJAKB V.1 (#595) en cuanto las «Kravitz 🇨🇷» más viejas se caen de la ventana. Y ya
    le tocaba a VR en ACAD: con el `anuncios.json` del 19/11, releer FAT BATTLES PALOOZA T.3 FECHA 6 (#438) y GALACTICOS
    DEL FREESTYLE VOL.1 (#608) le ponía «VR🇨🇴 +». Son 8 de 4.000 (19/11/2026).
    """
    return _SEP_SUELTO.sub('', str(texto or ''))


def candidato_de(texto):
    """Una inscripción como candidato de la canonización: sin mención, sin «+» suelto y la pareja con su «+». '' si no
    queda nombre. Es lo que hace `inscriptos_de()` con cada una; vive aparte para que el self-check pruebe lo mismo."""
    t = sin_separador_suelto(sin_mencion((texto or '').strip()))
    return con_mas(t) if t else ''


def inscriptos_de(sv):
    """Los nombres que se anotaron en el canal de inscripciones de `sv`.

    🔴 ESTE ES EL PARAMETRO QUE FALTABA, Y ES EL QUE DLX PIDIO. La llamada
    a `escuchar.resolver()` pasaba `ids=` y **no** `conocidos=`, que es
    justamente la lista de inscriptos de ese evento. Su docstring lo dice
    entero: *«cuando están, el parecido se busca contra ~16 candidatos en
    vez de contra todo el texto»*. Sin eso cae a parecido sobre el texto
    crudo de la llave, y de ahí sale la basura que se vio en la vitrina:

        nhp(sinlimites     <- cortado en el paréntesis
        fleivacheck)       <- la OTRA MITAD del mismo nombre
        papa               <- de «sosa+papa+ bna🇯🇴»
        XXXXX 🇳🇴 · Garxziiscity 🇦🇿 · El ultra knowledge 🇬🇦

    Cada pedazo se volvía una persona y agarraba la bandera del emoji que
    tenía al lado — y así aparecieron Noruega, Azerbaiyán y Gabón en un
    ranking de una liga hispanohablante.

    🔑 **Y UNA INSCRIPCION VALE MAS QUE CUALQUIER ALGORITMO DE NOMBRES**,
    que es lo que dice `bot/inscripciones.py` en su encabezado: es un
    mensaje que escribió la propia persona, así que el `author.id` es su
    Discord ID **firmado por Discord**. Medido el 21/09: cruzar los 371
    del padrón sin ID contra los 2.705 miembros de DRA daba **11 (3 %)**;
    por el canal es el 100 % y sin margen, porque no es un parecido. El
    caso que lo muestra: `tnor` se inscribe desde la cuenta `tenor_25499`.

    ⚠️ VAN TODOS LOS DEL SERVIDOR Y NO SOLO LOS DE ESE EVENTO. Se podría
    filtrar por fecha, pero **sobrar un candidato es barato y faltar uno
    es el bug de arriba**: si el inscripto no está en la lista, el nombre
    de la llave no tiene con qué canonizarse. Son 35 en total.

    ⚠️ Y SALE DE `datos/anuncios.json`, que el ciclo ya refresca en el
    paso anterior. Pedirle a Discord otra vez sería una segunda fuente
    para lo mismo, y la que se quede vieja no avisa.

    🔑 EN EL ORDEN DE `anuncios.json`, DE LA MÁS NUEVA A LA MÁS VIEJA, y
    ese orden importa: entre dos con el mismo nombre y sin la bandera de
    la llave, la canonización se queda con la última, la más vieja (ver
    `escuchar.canonizador()`, 19/11/2026). Y sin la mención de adelante
    ni el «+» suelto: ver `candidato_de()`.
    """
    if _INSC[0] is None:
        d = {}
        try:
            p = os.path.join(BASE, 'datos', 'anuncios.json')
            with io.open(p, encoding='utf-8') as f:
                for x in (json.load(f) or {}).get('inscripciones') or []:
                    t = candidato_de(x.get('texto'))
                    if t:
                        d.setdefault(x.get('servidor') or '', []).append(t)
        except (OSError, ValueError):
            # ⚠️ SIN INSCRIPTOS SE SIGUE, con el comportamiento de antes.
            # Quedarse sin procesar una llave porque falta un json es peor
            # que resolverla peor.
            d = {}
        _INSC[0] = d
    return _INSC[0].get(sv) or []


def ids_del_padron():
    """{discord_id: [nombres]}, del padrón más sus alias. `{}` si falla.

    🔴 SIRVE PARA RESOLVER AL CAMPEÓN CUANDO LO ESCRIBEN COMO MENCIÓN.
    Tres finales de hoy dicen `CAMPEÓN: <@979878316846768139>` mientras
    los competidores van por nombre: `norm()` borra la mención entera,
    así que no se parece a nadie y el campeón de esos tres eventos —el
    resultado que más puntos vale— se perdía.

    ⚠️ ES UNA **LISTA** Y NO UN NOMBRE, y no por prolijidad: hay un
    Discord ID repetido en el padrón —`979878316846768139` figura como
    Oasis y como Fullylo4ded— así que un dict se queda con el último y
    descarta al otro sin decirlo. Con la lista, el que decide cuál es no
    es el orden de lectura sino **cuál de los dos peleó esa batalla**.

    ⚠️ LOS ALIAS ENTRAN POR LO MISMO. La hoja `AKAs` existe justamente
    para que `Humilda` y `Humildad` sean la misma persona; un campeón
    mencionado cuyo nombre de padrón no coincide con cómo lo escribió el
    organizador se resuelve por ahí, que es un dato declarado y no un
    parecido.

    ⚠️ SI EL SHEET NO CONTESTA, `{}` Y NO REVIENTA. El lector corre en
    seco todas las noches dentro del ciclo y no puede tumbarlo: sin
    padrón esas menciones vuelven a quedar sin resolver, que es el
    comportamiento de antes, no uno peor.
    """
    if _IDS[0] is None:
        out = {}
        try:
            import construir_padron as PAD
            for x in PAD.cargar():
                if x.get('discord_id'):
                    out.setdefault(str(x['discord_id']), []).append(x['raw'])
            # 🔑 Y LA OTRA CUENTA DE ALGUIEN (`cuentas` de `akas_a_mano.json`), primera, para que el nombre que se muestre
            # sea el suyo. MARRUECOS EN VENTA (#359) menciona a <@681588123699904563>, la otra cuenta de Erian (Dlx,
            # 07/10/2026: «sí, esa es su otra cuenta»), y entró con su apodo de Discord de ese día: «Ab'l 🇦🇷 🇩🇴», y si se
            # relee hoy, «tabaco neopalestino». Una persona de más que cambia de nombre sola
            try:
                with io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
                    for quien_es, dids in ((json.load(f) or {}).get('cuentas') or {}).items():
                        for did in dids or ():
                            ya = out.setdefault(str(did), [])
                            if quien_es not in ya:
                                ya.insert(0, quien_es)
            except (OSError, ValueError):
                pass
        except Exception as e:                           # noqa: BLE001
            # ⚠️ EL FALLBACK ESTA BIEN Y EL SILENCIO NO. Devolver `{}` es
            # lo correcto —sin padron las menciones quedan sin resolver,
            # que es el comportamiento de antes— pero no decirlo hace que
            # el sintoma se lea al reves: los campeones anunciados con
            # `<@mencion>` se van a `Pendientes` y parece que el detector
            # falla, cuando lo que fallo fue **leer el padron**.
            #
            # Son tres finales de las 25 llaves medidas, asi que durante
            # la prueba se nota y no se entiende.
            print('   ⚠️ no pude leer el padrón (%s): las menciones van a '
                  'quedar\n      sin resolver. NO es el detector.'
                  % str(e)[:60])
            _IDS[0] = {}
            return _IDS[0]
        # 🔴 ESTO NUNCA AGREGO UN SOLO ALIAS, y el docstring de arriba
        # dice que si. `construir_akas.cargar()` devuelve el json ENTERO
        # —`{_leeme, alias, pares, no_confundir}`— y aca se iteraban esas
        # cuatro claves como si fueran alias: `_leeme` apuntando a una
        # lista. No fallaba, asi que el `except` de abajo tampoco avisaba;
        # simplemente no hacia nada.
        #
        # Medido el 24/09/2026 con la final de DESGRACIAS CON TöKĪØ: el
        # campeon es `<@1405241805733105704>`, ese ID es **Hassan** en el
        # padron, y el lado de la final dice `PRRR🇦🇴` —un alias de Hassan
        # declarado en la hoja AKAs—. Sin los alias, `Hassan` contra
        # `PRRR` no engancha y la final entera se iba a Pendientes.
        try:
            import construir_akas as AK
            mapa = (AK.cargar() or {}).get('alias') or {}

            def _real(a):
                # siguiendo la cadena, como `rankings.canon()`
                vis, k = set(), _norm_simple(a)
                while k in mapa and k not in vis:
                    vis.add(k)
                    k = _norm_simple(mapa[k])
                return k

            alias = {}
            for a in mapa:
                alias.setdefault(_real(a), []).append(a)
            for did, nombres in out.items():
                for n in list(nombres):
                    for a in alias.get(_real(n), []):
                        if a not in nombres:
                            nombres.append(a)
        except Exception as e:                           # noqa: BLE001
            # sin alias se sigue —es un extra—, pero se dice
            print('   ⚠️ sin alias para las menciones: %s' % str(e)[:60])
        # 🔑 Y EL NOMBRE CON EL QUE CADA UNO SE INSCRIBIO. Es lo que Dlx
        # pidio desde el principio —*«basate en el ID de los autores del
        # canal de inscripciones»*—: un `<@ID>` que se anoto como
        # `PRRR🇦🇴` se llama `PRRR🇦🇴` en esa llave, y eso lo firmo Discord.
        try:
            with io.open(os.path.join(BASE, 'datos', 'anuncios.json'),
                         encoding='utf-8') as f:
                for x in (json.load(f) or {}).get('inscripciones') or []:
                    did, t = str(x.get('discord_id') or ''), (x.get('texto') or '').strip()
                    if did and t:
                        l = out.setdefault(did, [])
                        if t not in l:
                            l.append(t)
        except (OSError, ValueError):
            pass
        _IDS[0] = out
    return _IDS[0]


def _norm_simple(s):
    return re.sub(r'[^a-z0-9]', '', str(s or '').lower())


def ids_de(hallazgo):
    """`{discord_id: [nombres]}`: el padrón y lo que Discord trae con cada
    mención de ese mensaje. Ver `escuchar.menciones_de()`."""
    ids = ids_del_padron()
    if hallazgo and hallazgo.get('menciones'):
        ids = dict(ids)
        for did, ns in hallazgo['menciones'].items():
            ya = list(ids.get(did) or [])
            ids[did] = ya + [n for n in ns if n not in ya]
    return ids


#: las personas de cada nombre que no dependen del servidor (la Lista y los AKAs), y las de cada servidor
_PERS = [None]
_PERS_SV = {}
_CORTOS = [None]


def _cortos_a_mano():
    """Los nombres de 1 y 2 letras que Dlx dijo de quién son (`pares` de `akas_a_mano.json`): ésos sí se reconocen.

    «za» es Provenza (Dlx, 04/10/2026, «2. A»), y `personas()` lo descartaba por corto: en la DEM UZBEKISTAN (FFA,
    06/10) Provenza ganó sus cuartos como «za» y salía «Walk-in 2» en semis, como si no hubiera jugado. La regla de
    los nombres cortos es contra adivinar; un par escrito por Dlx no es una adivinanza.
    """
    if _CORTOS[0] is None:
        try:
            pares = json.load(io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'),
                                      encoding='utf-8')).get('pares') or []
        except Exception:                                # noqa: BLE001
            pares = []
        _CORTOS[0] = {E.norm(n) for p in pares for n in p if 0 < len(E.norm(n)) < 3}
    return _CORTOS[0]


def _personas_base():
    """`(idx, de_la_lista)`: `{nombre normalizado: {persona}}` de la Lista y los AKAs, y qué personas son de la
    Lista. Una persona es `id:<Discord ID>`, o `n:<nombre>` si la Lista no tiene su cuenta. Se cachea."""
    if _PERS[0] is None:
        idx, lista = collections.defaultdict(set), set()
        try:
            import construir_padron as PAD
            filas = PAD.cargar() or []
        except Exception:                                # noqa: BLE001
            filas = []
        for x in filas:
            p = ('id:%s' % x['discord_id']) if x.get('discord_id') else ('n:%s' % E.norm(x.get('raw') or ''))
            if p in ('n:', 'id:'):
                continue
            lista.add(p)
            for n in (x.get('raw'), x.get('full')):
                if E.norm(n):
                    idx[E.norm(n)].add(p)
        try:
            import construir_akas as AK
            mapa = (AK.cargar() or {}).get('alias') or {}
        except Exception:                                # noqa: BLE001
            mapa = {}
        for a in mapa:
            # siguiendo la cadena, como `ids_del_padron()`
            vis, k = set(), E.norm(a)
            while k in mapa and k not in vis:
                vis.add(k)
                k = E.norm(mapa[k])
            reales = {p for p in idx.get(k) or () if p in lista}
            if len(reales) == 1 and E.norm(a):
                idx[E.norm(a)] |= reales
        _PERS[0] = (idx, lista)
    return _PERS[0]


def _inscripciones_solas(sv):
    """`{nombre normalizado: {id:<cuenta>}}`: con qué nombre se anotó cada cuenta en el servidor `sv`.

    ⚠️ SÓLO LAS DE UN NOMBRE, Y NO LAS DE QUIEN ANOTA A OTROS: es la regla de `decidir._inscritos()`. Una
    inscripción de pareja no dice quién es quién, y una cuenta que se anotó con dos nombres distintos («Player» y
    «Steven», desde la del organizador) está anotando gente, no a sí misma. Dos grafías del mismo sí valen.
    🔤 Y EL MISMO CON UN ERROR DE TIPEO TAMBIÉN, con el resguardo y la bandera de `decidir` (la auditoría de los
    lectores, punto 30, 19/11/2026): «PHOBOS 🇲🇽» y «Phobia 🇲🇽» desde @fobosrap17 en FFA. Ver
    `decidir.grafias_de_cuenta()`, `de_otra_cuenta()` y `choca_bandera()`; lo que entró así deja su bandera en
    `_PERS_SV_B`, y `personas()` no se lo da a un nombre de la llave con otra.
    """
    if sv not in _PERS_SV:
        try:
            import decidir as D
            with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as f:
                ins = (json.load(f) or {}).get('inscripciones') or []
        except (OSError, ValueError, ImportError):
            ins, D = [], None
        _PERS_SV[sv], _PERS_SV_B[sv] = inscripciones_solas_de(ins, sv, D) if D is not None else ({}, {})
    return _PERS_SV[sv]


def inscripciones_solas_de(ins, sv, D, resguardo=None):
    """`({nombre: {id:<cuenta>}}, {(nombre, persona): banderas})` de `_inscripciones_solas()`, de la lista cruda de
    inscripciones. `D` es `decidir`; `resguardo`, `(duenos, usados, hermanas)` (sin eso, `_resguardo()`)."""
    por, usado = collections.defaultdict(list), collections.defaultdict(set)
    todas = collections.defaultdict(list)
    for x in ins or ():
        did = str(x.get('discord_id') or '')
        if not did.isdigit():
            continue
        t = re.sub(r'\(.*?\)|\(.*$', ' ', str(x.get('texto') or ''))
        partes = [q for p in D._SEP_INSC.split(t) for q in D._ENTRE_BANDERAS.split(p)]
        ns = [E.norm(p) for p in partes if len(E.norm(p)) >= 2]
        if len(ns) == 1:
            # ⚠️ quién usó cada nombre, en TODOS los servidores: el resguardo es el de `decidir`, que mira todos
            usado[ns[0]].add(did)
            todas[did].append((ns[0], frozenset(D._BANDERA.findall(t))))
            if (x.get('servidor') or '') == sv:
                por[did].append((ns[0], frozenset(D._BANDERA.findall(t))))
    out, flags = collections.defaultdict(set), {}
    duenos, usados, hermanas = resguardo or (_resguardo(D) if por else ({}, {}, {}))
    for n, ds in usados.items():
        usado[n] |= set(ds)
    for did, xs in por.items():
        g = D.grafias_de_cuenta(xs)
        # ⚠️ LA GRAFÍA NUEVA, CON TODOS LOS SERVIDORES, COMO `decidir.indice_inscritos()` (revisión del punto 30,
        # 20/11/2026). Por servidor, el lector tomaba 3 cuentas más que decidir: la de Soulb en CH («Ojitos» y «ojos
        # melancólicos») —que en otros servidores anota a Abel, Animus, 99, Cazafla…—, la de Calíz en FDS y la de Krish
        # en LKR. La regla de siempre (`siempre`) sigue por servidor, como era
        if g == 'parecido' and not D.grafias_de_cuenta(todas[did]):
            continue
        if not g or (g == 'parecido' and D.de_otra_cuenta({n for n, _b in xs}, did, duenos, usado,
                                                           hermanas.get(did))):
            continue
        fl = next(iter({b for _n, b in xs if b}), frozenset())
        for n, _b in xs:
            out[n].add('id:%s' % did)
            if g == 'parecido':
                flags[(n, 'id:%s' % did)] = fl
    # 🔑 y el de la pareja con la bandera de la cuenta: «belleza🇮🇨» es Provenza (`decidir.suyos_de_pareja()`)
    for did, sv2, n in D.suyos_de_pareja(ins):
        if sv2 == sv:
            out[n].add('id:%s' % did)
    return out, flags


#: 🔤 `{servidor: {(nombre, persona): banderas}}` de lo que `_inscripciones_solas()` tomó por la grafía nueva
_PERS_SV_B = {}
#: el resguardo de `decidir.de_otra_cuenta()`, con los nombres como los compara este lector (`escuchar.norm`)
_RESGUARDO = [None]


def _resguardo(D):
    """`(duenos, usados, hermanas)` para `decidir.de_otra_cuenta()`: la Lista, la hoja AKAs, las otras cuentas, el
    historial de inscripciones y las menciones de llaves y podios. Los mismos datos que `decidir._resguardo()`, con la
    clave de este lector. Se arma una vez."""
    if _RESGUARDO[0] is None:
        def leer(nombre):
            try:
                with io.open(os.path.join(BASE, 'datos', nombre + '.json'), encoding='utf-8') as f:
                    return json.load(f) or {}
            except (OSError, ValueError):
                return {}
        try:
            import construir_padron as PAD
            filas = PAD.cargar() or []
        except Exception:                                # noqa: BLE001
            filas = []
        try:
            import construir_akas as AK
            mapa = (AK.cargar() or {}).get('alias') or {}
        except Exception:                                # noqa: BLE001
            mapa = {}
        cuentas = leer('akas_a_mano').get('cuentas') or {}
        _RESGUARDO[0] = (D.duenos_de(filas, mapa, cuentas, norm_=E.norm),
                         D.usados_de(leer('inscritos_hist').get('filas') or [],
                                     leer('identidad_llaves').get('eventos') or {},
                                     leer('podio_menciones').get('eventos') or {}, norm_=E.norm),
                         D.hermanas_de(filas, cuentas))
    return _RESGUARDO[0]


def personas(sv='', menciones=None):
    """`quien(nombre) -> frozenset de personas`: de quién es un nombre de llave, con lo que el sistema SABE.

    🔑 Dlx, 02/10/2026: *«te dije múltiples vías para detectar quiénes participan… esto es lo más difícil de este
    sistema, reconocer a las personas, y más cuando hacen esas cosas troll»*. La DOS GENERACIONES UN DESTINO VOL 2
    (FFA, 01/10) lo mostró: Oasis jugó octavos como «Park-Ji Sung🇰🇷» y cuartos como «Oasis🇨🇱», y el lector no los
    unía —el campeón salió walk-in y cobró la mitad—, cuando la hoja AKAs ya decía que eran el mismo y la inscripción
    «Park-Ji Sung🇰🇷» la había escrito su cuenta.

    Los nombres de una persona salen de cuatro lugares, y ninguno es un parecido:

        la Lista            su nombre y su nombre completo
        la hoja AKAs        sus alias, siguiendo la cadena
        las inscripciones   la de su propia cuenta en ESE servidor (`_inscripciones_solas()`)
        las menciones       lo que Discord trae de cada `<@ID>` del mensaje

    ⚠️ UN NOMBRE DE DOS PERSONAS DE LA LISTA NO ES DE NINGUNA: devuelve vacío y la llave se lee como antes. Una
    persona de la Lista sin cuenta (`n:`) y la cuenta que se anotó con ese nombre (`id:`) sí van juntas: es la
    misma regla que `decidir._se_anoto_como()`.
    ⚠️ LOS NOMBRES DE 1 Y 2 LETRAS NO: «7» y «27» existen, y se parecen a demasiado. Salvo los que Dlx dijo de
    quién son (`_cortos_a_mano()`: «za» es Provenza).
    """
    idx, lista = _personas_base()
    insc = _inscripciones_solas(sv or '')
    flags = _PERS_SV_B.get(sv or '') or {}
    men = collections.defaultdict(set)
    for did, ns in (menciones or {}).items():
        for n in ns or ():
            if E.norm(n):
                men[E.norm(n)].add('id:%s' % did)
    try:
        import decidir as D
        choca = D.choca_bandera
    except ImportError:
        choca = lambda _n, _b: False                    # noqa: E731

    def quien(nombre):
        k = E.norm(nombre)
        if len(k) < 3 and k not in _cortos_a_mano():
            return frozenset()
        # 🔤 lo que entró por un tipeo de su propio nombre, sólo con su bandera (`decidir.choca_bandera()`, punto 30)
        de_insc = {x for x in insc.get(k) or () if not (flags and choca(nombre, flags.get((k, x))))}
        ps = set(idx.get(k) or ()) | de_insc | set(men.get(k) or ())
        if not ps:                                       # 🔤 «TOKIO» es TøKīØ: con las letras de siempre (`sheet/letras.py`)
            ps = en_limpio(nombre)
        if len(ps & lista) > 1:
            return frozenset()
        return frozenset(ps)

    _ll = [None]

    def en_limpio(nombre):
        import letras
        if _ll[0] is None:
            _ll[0] = collections.defaultdict(set)
            for d in (idx, insc, men):
                for n, xs in d.items():
                    # sólo lo escrito con adornos, o contra un nombre con adornos: lo demás ya lo encontró `E.norm()`
                    _ll[0][letras.llano(n)].add((n, frozenset(xs)))
        q = letras.llano(nombre)
        if len(q) < 3:
            return set()
        ps = set()
        for n, xs in _ll[0].get(q) or ():
            if not choca(nombre, None) and not any(flags and choca(nombre, flags.get((n, x))) for x in xs):
                ps |= xs
        return ps if len(ps & lista) <= 1 else set()
    return quien


def _ms_de(iso):
    """Un ISO (UTC si no dice zona) a milisegundos, o `None`."""
    try:
        t = datetime.datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    except (TypeError, ValueError):
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=datetime.timezone.utc)
    return int(t.timestamp() * 1000)


def _iso_de(ms):
    return datetime.datetime.fromtimestamp(int(ms) / 1000.0, datetime.timezone.utc).isoformat(timespec='seconds')


#: «REPLICA : RAIZER 🆚 DIOS» (RANKED 2, FDS, 13/11/2026): la réplica anotada como batalla en #veredictos
_REPLICA_V = re.compile(r'(?i)^\s*r[eé]plica\b\s*[:.\-–]?\s*')


def _cobertura(V, rs, quien=None):
    """`(faltan, sobran)`: lo que una llave de #veredictos (`V`) y la del organizador (`rs`, `escuchar.rondas_de()`) no
    comparten, BATALLA CON BATALLA y en todas las rondas. Pura (salvo `quien`, `personas()`).

    🔴 #556 «la palera del edi» (FFA, 01/11/2026) y #564 «Rayos y Centellas» (URBF, 03/11/2026): la de #veredictos
    estaba recortada y reemplazó a la del organizador. A la de #556 le faltaban el octavo de seis (lrs, lisen, makmah,
    Monet, Kravitz, geoka) y dos de los cuatro cuartos; a la de #564, la triple Miniboy/Dominik/Lizeninn. El chequeo
    miraba sólo la 1.ª ronda, con un 75 % que las dos pasaban (3 de 4), y contaba la réplica como batalla.

    Cada batalla del organizador busca la de #veredictos de su misma ronda con la que comparte más gente (por nombre,
    con el mismo nombre escrito más largo —PRAISERIZA y PRAISERIZAS— o casi igual —MR STILL BALIN y mr still ballin—,
    o por ser la misma persona con `quien`), una con una. La réplica de #veredictos no es una batalla: su renglón dice
    «réplica» o repite a la gente de la batalla de antes. Lo del organizador que queda sin pareja es:

      · `nadie`  ninguno de sus lados aparece en #veredictos: no se jugó. Es la tolerancia que nació con la DOS
                 GENERACIONES VOL 2 (FFA, 01/10/2026: «un octavo sin nadie»)
      · `wo`     un 1 contra 1 en el que uno aparece y el otro no aparece en toda la noche: no se presentó. Es la ①
                 de #632 RANKED 2 (FDS, 13/11/2026: Izaya tachado y jugando en la ACADEMIA a esa hora), que Dlx aprobó
                 así el 16/11/2026 (5.65)
      · `falta`  todo lo demás: la batalla se jugó —dos de sus lados estaban esa noche, o en una de tres o más pasó
                 alguien— y #veredictos no la tiene

    `faltan` son las `(ronda, lados, clase)` sin pareja, de las tres clases; `sobran`, las batallas de #veredictos sin
    pareja en la del organizador (la DOS GENERACIONES: el octavo de Zignos, Abyssus, Korey, Eyou y Tayo).
    """
    import difflib

    def k(x):
        return E.norm(E.HISTORIA.sub('', _REPLICA_V.sub('', str(x or ''))))

    def igual(a, b):
        ka, kb = k(a), k(b)
        if not ka or not kb:
            return False
        if ka == kb or (min(len(ka), len(kb)) >= 4 and (ka.startswith(kb) or kb.startswith(ka))):
            return True
        if min(len(ka), len(kb)) >= 5 and difflib.SequenceMatcher(None, ka, kb).ratio() >= 0.88:
            return True
        if quien is not None:
            qa, qb = quien(a), quien(b)
            return bool(qa and qb and qa & qb)
        return False

    ver = [(E.ALIAS.get(b[0], b[0]), list(b[1])) for b in batallas_sin_replica(V, igual)]
    org = [(E.ALIAS.get(r[0], r[0]), list(b)) for r in rs for b in r[1] if b]
    # 🔑 LA PAREJA DE MÁS GENTE EN COMÚN PRIMERO, en toda la ronda: en #556 «MR STILL BALIN 🆚 BLITZ 🆚 LISEN» comparte
    # uno con el octavo de seis (lisen) y dos con el de tres (BLITZ y mr still ballin), y es del de tres
    pares = sorted(((sum(1 for x in lados if any(igual(x, y) for y in vl)), -i, -j)
                    for i, (r, lados) in enumerate(org) for j, (vr, vl) in enumerate(ver) if vr == r), reverse=True)
    de_org, de_ver = set(), set()
    for n, i, j in pares:
        if n > 0 and -i not in de_org and -j not in de_ver:
            de_org.add(-i)
            de_ver.add(-j)
    faltan = []
    for i, (r, lados) in enumerate(org):
        if i in de_org:
            continue
        hay = [x for x in lados if any(igual(x, y) for _vr, vl in ver for y in vl)]
        faltan.append((r, lados, 'nadie' if not hay else 'wo' if len(lados) == 2 and len(hay) == 1 else 'falta'))
    sobran = [(r, lados) for j, (r, lados) in enumerate(ver) if j not in de_ver]
    return faltan, sobran


def batallas_sin_replica(V, igual=None):
    """Las batallas de una llave de #veredictos sin la réplica, que no es otra batalla: el renglón que dice «réplica»
    («REPLICA : RAIZER 🆚 DIOS», #632 RANKED 2, FDS, 13/11/2026) o el que vuelve a nombrar sólo a gente de la batalla de
    antes, en la misma ronda. `igual(a, b)`: si dos nombres son el mismo (por defecto, `escuchar.norm()`)."""
    igual = igual or (lambda a, b: bool(E.norm(a)) and E.norm(_REPLICA_V.sub('', a)) == E.norm(_REPLICA_V.sub('', b)))
    out, ant = [], None
    for b in V.get('batallas') or ():
        lados = list(b[1])
        if ant is not None and ant[0] == b[0] and (any(_REPLICA_V.match(str(x)) for x in lados) or (
                len(lados) >= 2 and all(any(igual(x, y) for y in ant[1]) for x in lados))):
            continue
        out.append(b)
        ant = b
    return out


def _dichas(bats, n=3):
    """«octavos: A 🆚 B · cuartos: C 🆚 D» de unas `(ronda, lados, …)`, las primeras `n` y cuántas más."""
    t = ' · '.join('%s: %s' % (b[0].lower(), ' 🆚 '.join(b[1])) for b in bats[:n])
    return t + (' y %d más' % (len(bats) - n) if len(bats) > n else '')


def llave_de_veredictos_para(g, llaves_v=None, motivo=None, elegida=None):
    """La llave de #veredictos que es ESTE evento y está completa, o `None`. Ver `hallazgo_de_veredicto()`.

    Tiene que ser del mismo servidor, de entre 3 horas antes de la llave y 6 después de su último toque, con la mayoría
    de la gente en común (`escuchar.veredicto_de()`), con su final decidida (`escuchar.completa()`), y tiene que
    EMPEZAR donde empieza la llave del organizador: la misma primera ronda, con al menos 3 de cada 4 de sus batallas
    (sin la réplica, que no es una batalla). Una de veredictos que arrancó a mitad del evento dejaría afuera las
    primeras rondas. Si dos sirven, ninguna.

    🔴 Y TIENE QUE TENER TODAS LAS BATALLAS QUE SE JUGARON, EN TODAS LAS RONDAS (19/11/2026). #556 «la palera del edi»
    (FFA, 01/11) y #564 «Rayos y Centellas» (URBF, 03/11) se cargaron con una de #veredictos recortada: a la de #556 le
    faltaban el octavo de seis y dos de los cuatro cuartos —13 personas en la escala de 8–15 en vez de 17 en la de 16+,
    Over campeón con 4.375 en vez de 10.000, Makmah y Geoka «walk-in» y Snow, Lrs, lisen, Monet y Kravitz sin fila—, y a
    la de #564, la triple Miniboy/Dominik/Lizeninn. Batalla con batalla (`_cobertura()`):
      · si no le falta ninguna que se haya jugado, manda la de #veredictos, como siempre;
      · si le falta alguna y no trae nada que la del organizador no tenga, está recortada: se queda la del organizador
        (que en los dos casos se lee bien);
      · si le falta alguna Y trae batallas que la del organizador no tiene, las dos dicen cosas distintas y no se
        adivina: `None`, y con `motivo` (una lista) se anota `('dos', qué)` para preguntarlo en ✅ Decidir.
    `elegida` es lo que Dlx contestó ahí («organizador» o «veredictos», `decidir.llave_elegida()`), y manda; puede ser
    una función, que se llama sólo si hace falta.
    En `motivo` también va `('recortada', qué)`, para que la corrida lo diga.
    """
    lls = llaves_v if llaves_v is not None else E._VER_LLAVES[0]
    if not lls or not g.get('llaves'):
        return None
    guild = g['llaves'][0].get('guild')
    sv = codigo_servidor(guild)[0]
    ts = [x for h in g['llaves'] for x in (_ms_de(h.get('cuando')), _ms_de(h.get('editado'))) if x]
    if not ts:
        return None
    q = personas(sv, {d: n for h in g['llaves'] for d, n in (h.get('menciones') or {}).items()})
    cands = [V for V in lls if E.completa(V) and
             E.veredicto_de(V, list(g.get('plantel') or ()), guild, min(ts) - 3 * 3600000, max(ts) + 6 * 3600000,
                            quien=q)]
    if len(cands) != 1:
        return None
    V = cands[0]
    rs = [r for h in g['llaves'] for r in E.rondas_de(h.get('texto') or '')]
    # 🔑 UN EVENTO DE EQUIPOS SE QUEDA CON LA LLAVE DEL ORGANIZADOR (PRITTY FREE, FFA, 07/10/2026, MULTIVERSE 1-4). En
    # #votaciones los jueces escriben el equipo en mayúsculas y SIN separador —«NEMI PRESAGIO DELUX», «CRONOX
    # XCLUSIVO», «VELATZ SNOW NEO»—, y el #425 se cargó con cinco «personas» que eran equipos y sin los puntos de nueve
    # (Dlx: «estas son 3 personas diferentes»). La del organizador los separa (`cronox+xclusivo`, `Nemi x presagio x
    # dantedelux`). El reemplazo es para la llave recortada de un 1 contra 1 (DOS GENERACIONES VOL 2)
    if any('+' in str(x) for r in rs for b in r[1] for x in b):
        return None
    previa = []
    if rs:
        r0 = E.ALIAS.get(rs[0][0], rs[0][0])
        # 🔑 LA PREVIA DEL ORGANIZADOR QUE #VEREDICTOS NO TRAE SE LE SUMA ADELANTE (19/11/2026). RANKED 2 (#632, FDS,
        # 13/11) se cargó con la llave de #veredictos —la que Dlx aprobó el 16/11 (5.65)—, guardada en
        # `datos/veredictos.json` antes de que se leyera «# PLAY - OFF» (`escuchar.PLAY_OFF`); ese canal ya no se relee.
        # Con el play-off leído en la del organizador, las dos dejaban de empezar igual y la del organizador se quedaba
        # con todo: Izaya, que no peleó («MC AREPA PASA DEFRENTE»), cobraba cuartos, y se perdía el 3.er puesto que esa
        # llave no deja leer. La de #veredictos sigue mandando si empieza en la SEGUNDA ronda del organizador y lo único
        # que le falta es la previa: se le pone adelante, con el ganador que da la llave del organizador. Así entran
        # SOSATR y Nxuz, que jugaron el play-off, y lo demás queda como se aprobó
        if (r0 == 'FILTROS' and V['batallas'][0][0] != 'FILTROS' and len(rs) > 1
                and E.ALIAS.get(rs[1][0], rs[1][0]) == V['batallas'][0][0]):
            previa = [[b[0], list(b[1]), b[2], b[3], list(getattr(b, 'pasan', None) or [])]
                      for h in g['llaves'] for b in E.resolver(h.get('texto') or '') if b[0] == 'FILTROS']
            rs, r0 = rs[1:], V['batallas'][0][0]
        # ⚠️ la réplica no completa el cupo: en #632 «REPLICA : RAIZER» era la 4.ª de los cuartos
        vr0 = [bt for bt in batallas_sin_replica(V) if bt[0] == V['batallas'][0][0]]
        if V['batallas'][0][0] != r0 or len(vr0) < 0.75 * len(rs[0][1]):
            return None
        faltan, sobran = _cobertura(V, rs, q)
        jugadas = [f for f in faltan if f[2] == 'falta']
        if jugadas and callable(elegida):
            elegida = elegida()
        if jugadas and elegida != 'veredictos':
            if elegida == 'organizador':
                return None
            que = ('a la de #veredictos le faltan %d batallas que se jugaron (%s)' % (len(jugadas), _dichas(jugadas))
                   if len(jugadas) > 1 else
                   'a la de #veredictos le falta una batalla que se jugó (%s)' % _dichas(jugadas))
            if sobran:
                que += ' y trae %d que la del organizador no tiene (%s)' % (len(sobran), _dichas(sobran))
            if motivo is not None:
                motivo.append(('dos' if sobran else 'recortada', que))
            return None
    return dict(V, batallas=previa + list(V['batallas'])) if previa else V


def _canal_de(link):
    """El canal de un link de Discord (`…/channels/<guild>/<canal>/<mensaje>`), o `''`."""
    p = str(link or '').rstrip('/').split('/')
    return p[-2] if len(p) >= 3 and p[-1].isdigit() and p[-2].isdigit() else ''


def _canales_veredictos():
    """Los #veredictos de la Liga que recuerda el barrido (`escuchar.canales_veredictos()`, en `E.MEMORIA`)."""
    try:
        with io.open(E.MEMORIA, encoding='utf-8') as f:
            return set(((json.load(f) or {}).get('veredictos') or {}).keys())
    except (OSError, ValueError, AttributeError):
        return set()


def ligas_de(g):
    """Los códigos de servidor de las llaves de `g` que CUENTAN (de la Liga), en orden. Es la clave con que se anota y se
    busca lo que Dlx decide de un evento: `ligas[0]` en `main()`, y la respuesta de «Dos llaves» se busca con lo mismo
    (20/11/2026: se buscaba con el servidor de la primera llave del grupo, que puede no contar)."""
    return [codigo_servidor(h.get('guild'))[0] for h in g.get('llaves') or () if codigo_servidor(h.get('guild'))[1] == 'liga']


#: ⏸️ LO QUE ESPERA LA RESPUESTA DE DLX: `{(evento, servidor, fecha): pregunta}` de eventos YA CARGADOS que la lectura de
#: la rama de los lectores cambiaría por una regla nueva, cuando el cambio depende de una pregunta que Dlx todavía no
#: contestó. Dlx, 01/12/2026, al juntar `claude/lectores-hoy` con main («haz todos»): las preguntas abiertas del informe
#: NO se contestan solas, van a ✅ Decidir. Mientras espera, el evento queda como está cargado (lo mismo que hace
#: `traba_de_veredictos()` con #556 y #564) y la pregunta va a `Pendientes`. Se suelta con «Sí cuenta» (la lectura
#: nueva) o sacando la entrada de acá cuando Dlx contesta otra cosa; «No cuenta» lo saca, como siempre.
ESPERAN_A_DLX = {
    ('RED BULL COLOMBIA', 'LKR', '09/11'): (
        'la llave dice «- L VS LIZENINN», «- L VS MINIBOY» y «- RICARD VS L». ¿«L 🇨🇴» es una persona que jugó? Si lo es, '
        'el evento pasa de 14 a 16 participantes (escala 16+, de 26.375 a 48.000 pts), L cobra la semifinal (5.250) y '
        'Miniboy gana su octavo contra Number VE, porque juega cuartos contra L: el organizador había contestado «ganó '
        'NUMBER» con la llave leída a medias. «Sí cuenta» = así; si no, di quién es L'),
    ('__ RAP EXHIBITION 2 8 __', 'SR', '29/09'): (
        '¿«CEEGE» es IFX 🇦🇷? Su AKA es «Ceegee» (una letra menos) y la regla nueva de la grafía los uniría: IFX +1.250 '
        'y CEEGE -1.250. «Sí cuenta» = son la misma persona; la pregunta «¿quién es CEEGE?» sigue abierta también'),
    ('ELITE FESTIVAL VOL. 1', 'ACAD', '13/11'): (
        '¿el «sosa🇺🇾» de la llave es .SosaATR y no Sosa 🇦🇷? La regla nueva lo une por la inscripción con su bandera '
        '(«sosa🇺🇾»): .SosaATR +1.250 y Sosa -1.250. Además «3. CHOP» pasa a ser CHOP (28 a 24 participantes, misma '
        'escala). «Sí cuenta» = así'),
    ('LLAVES PARA LA DISCORD STYLE 17', 'DDS', '23/10'): (
        'la batalla «CARLOS vs MARTINES» a la que contestaste «Nadie siguió» el 14/11 (como una semifinal) está debajo de '
        '«••• TERCER LUGAR •••»: la lectura nueva la lee como el tercer puesto, y MARTINES (que en esa llave sólo juega '
        'ahí; MARTINEZ, que es MaYeuTyK, jugó las semis) deja de cobrar 5.250. ¿MARTINES es MARTINEZ? «Sí cuenta» = así'),
    # 🥊 22/12/2026: los que se cargaron con una batalla sin leer. Las reglas del lector ya los leen bien, pero cargar es
    # reemplazar y mueven puntos: cada uno espera el «Sí cuenta» de Dlx. Los puntos, medidos en seco con el motor ese día
    ('Opening Especial Pashion 3', 'ACAD', '16/12'): (
        'faltó la batalla de Last contra Dominick y Dios. Con ella son 9 personas y todos cobran más: Player 5.000 → 7.500, '
        'Majiztral 3.750 → 5.000, DG4 2.625 → 3.500, Last 1.312 → 3.500, Krish, Chuwin y Keider 1.250 → 2.000, y entran '
        'Dominick y Dios con 2.000. «Sí cuenta» = corregirlo'),
    ('BATALLA 1', 'WOF', '11/12'): (
        'dos batallas de tres quedaron a medias: Cast contra Efimero y Porfirio, y Ruvick contra Cast y Molusco. Entran '
        'Porfirio y Molusco con 2.000 puntos, y Cast pasa de 3.500 a 3.750. «Sí cuenta» = corregirlo'),
    ('Crisz vsMi lidel', 'WOF', '01/12'): (
        'faltó la batalla de Crisz contra Mi lidel, que quedó como nombre del evento. Mi lidel pasa de 2.500 a 5.000 y CrisZJ '
        'entra con 2.000. «Sí cuenta» = corregirlo'),
    ('Darnbless vVSEfimero', 'WOF', '16/12'): (
        'faltó la batalla de DarnBless contra Efimero, que quedó como nombre del evento. DarnBless pasa de 1.500 a 3.000 y '
        'Efimero entra con 2.000. «Sí cuenta» = corregirlo'),
    ('LIGA FENIX', 'UFLUC', '17/12'): (
        '¿Makmah, Cinexfilo y Last compitieron los tres por separado? El organizador contestó que ganó Makmah, pero el menú no '
        'le ofrecía a Last solo, y en la semifinal está Last solo. Si fue de tres y ganó Last: Cinexfilo 1.000 → 2.000 y Makmah '
        'entra con 2.000. «Sí cuenta» = de tres, ganó Last'),
    ('(sin titulo)', 'SGR', '08/12'): (
        'en cuartos, Bau contra Rödas quedó sin ganador. Ganó Bau: Rödas pasó por su otra batalla, contra Molusco. Rödas pasa '
        'de 3.500 a 3.750. «Sí cuenta» = corregirlo'),
    ('SNAKE NAVIRAP', 'SR', '21/12'): (
        'se cargó una plantilla vacía: todos los lugares dicen «SINEDITAR». Hay 1.250 puntos a nombre de «SINEDITSR», que no '
        'es nadie. «No cuenta» = sacarla del ranking'),
}
#: el origen de esa pregunta en `Pendientes`. ⚠️ Sin «llaves»: con «llaves», ✅ Decidir la lee como una llave retenida
ORIGEN_ESPERA = 'lector: espera a Dlx'


def espera_a_dlx(nom, sv, fec, cargado, decision):
    """⏸️ La pregunta de `ESPERAN_A_DLX` que frena este evento, o `None`. Pura: `cargado` es el evento ya cargado (o
    `None`) y `decision` la de ✅ Decidir para el evento («cuenta» la suelta). Sólo frena lo YA CARGADO: lo nuevo no
    está en la lista."""
    q = ESPERAN_A_DLX.get((nom, sv, fec))
    if not q or not cargado or decision == 'cuenta':
        return None
    return q


def cargado_como(nom, sv, fec, cargadas=None):
    """El evento YA CARGADO (`datos/llaves_t1.json`) con esta identidad —nombre, servidor y fecha—, o `None`."""
    return next((ll for ll in (_cargadas() if cargadas is None else cargadas)
                 if ll.get('sv') == sv and ll.get('fecha') == fec and E.norm(ll.get('nombre')) == E.norm(nom)), None)


def cargada_de_veredictos(nom, sv, fec, g, cargadas=None, canales=None):
    """⚖️ El evento YA CARGADO como `(nom, sv, fec)` que entró con la llave de #veredictos, o `None`.

    Se sabe por el LINK que quedó guardado en `datos/llaves_t1.json`: el de una llave de #veredictos es el mensaje de
    #votaciones (en #556, el canal 1487206164864438513) y no el de la llave del organizador. Tiene que ser TODO de un
    #veredictos y no ser de este grupo: FDS publica algunas llaves en su propio #veredictos, y ésa es la del
    organizador. ⚠️ Por el link y no por la memoria de #veredictos (`escuchar.VER_DIAS`, 21 días): cuando esa memoria
    vence, la llave de los jueces deja de estar, y el lector cargaría la del organizador sin que nadie lo elija."""
    canales = _canales_veredictos() if canales is None else canales
    if not canales:
        return None
    propios = {'https://discord.com/channels/%s/%s/%s' % (h.get('guild'), h.get('canal_id'), h.get('msg_id'))
               for h in g.get('llaves') or () if h.get('msg_id')}
    for ll in (_cargadas() if cargadas is None else cargadas):
        if ll.get('sv') != sv or ll.get('fecha') != fec or E.norm(ll.get('nombre')) != E.norm(nom):
            continue
        ls = [x for x in ll.get('links') or () if x]
        if ls and all(_canal_de(x) in canales for x in ls) and not set(ls) & propios:
            return ll
    return None


def _puntos_por_persona(tabla):
    """`{clave: puntos}` de una tabla `[(nombre, puesto, puntos)]` o de los `resultados` del motor."""
    from comun.claves import clave
    out = collections.Counter()
    for x in tabla or ():
        n, p = (x.get('rapero'), x.get('puntos')) if isinstance(x, dict) else (x[0], x[2])
        out[clave(n)] += int(p or 0)
    return dict(out)


def _puntos_con_motor(filas, ll):
    """Lo que pagaría el motor con `filas`, como lo carga `procesar_entrada.py`: `{clave: puntos}`, o `None`."""
    try:
        import motor
        ev = motor.procesar([dict(f) for f in filas], num=int(ll.get('n') or 0), fecha=ll.get('fecha'),
                            servidor=ll.get('sv'), tab=motor.tablas(), mods=motor.modificadores())
    except Exception:                                    # noqa: BLE001
        return None
    return _puntos_por_persona(ev.get('resultados'))


def traba_de_veredictos(nom, sv, fec, g, filas, elegida=None, cargadas=None, canales=None, puntos=None):
    """🔒 `(retener, qué)`: si el evento YA ESTÁ CARGADO con la llave de #veredictos y esta corrida cargaría otra cosa.

    🔴 #556 «la palera del edi» (FFA, 01/11) y #564 «Rayos y Centellas» (URBF, 03/11) se cargaron con una llave de
    #veredictos recortada, y desde el 19/11 la recortada deja la del organizador (`llave_de_veredictos_para()`). Pero
    cargar es REEMPLAZAR: `procesar_entrada.numeros_por_evento()` reusa el número del evento con el mismo nombre,
    servidor y fecha, y todo lo de abajo lo pisa. O sea que la corrida siguiente los volvía a pagar sin que Dlx dijera
    nada —#556 de 19.500 a 48.000 y #564 de 15.875 a 29.500— y con errores de identidad en la del organizador (en #556
    «Zaik 🇪🇸+KRAVITZ🇨🇷» como un lado y lisen pegado a Mito; en #564 «Dominick el disonantico🇵🇪» sin resolver). Y lo
    mismo pasa solo, con el código de antes, cuando vence la memoria de #veredictos (21 días).

    Así que lo cargado con #veredictos no cambia solo: se retiene (el lector hace `continue`, y lo cargado queda como
    está) y se le pregunta a Dlx en ✅ Decidir como «Dos llaves», con los puntos de antes y los de después.
      · `elegida == 'organizador'`: Dlx eligió la del organizador, y se carga;
      · `elegida == 'veredictos'`: queda la cargada, sin preguntar otra vez;
      · y si con lo de ahora el motor paga exactamente lo mismo a cada uno, no hay nada que preguntar.
    `puntos(filas, ll)` -> `{clave: puntos}` (por defecto, el motor: `_puntos_con_motor()`); `None` si no se pudo, y
    entonces se retiene igual, que es lo seguro."""
    ll = cargada_de_veredictos(nom, sv, fec, g, cargadas, canales)
    if not ll or elegida == 'organizador':
        return False, ''
    if elegida == 'veredictos':
        return True, ''
    antes = _puntos_por_persona(ll.get('tabla'))
    despues = (puntos or _puntos_con_motor)(filas, ll)
    if despues is not None and despues == antes:
        return False, ''
    que = ('ya está cargado con la de #veredictos (#%s: %s pts entre %d personas), y con la del organizador sería %s'
           % (ll.get('n'), '{:,}'.format(sum(antes.values())).replace(',', '.'), len(antes),
              ('%s pts entre %d personas' % ('{:,}'.format(sum(despues.values())).replace(',', '.'), len(despues)))
              if despues is not None else 'otra cosa (el motor no la pudo calcular)'))
    return True, que


def _ronda_siguiente(bats):
    """Quién pasa de cada batalla SIN VOTO de una llave de #veredictos, con los nombres ya canonizados. Toca `bats`
    (`[ronda, lados, ganador, razón, pasan]`) en su lugar, como `hallazgo_de_veredicto()` los arma.

    🔴 #556 «la palera del edi» (FFA, 01/11/2026): `escuchar.llaves_de_veredictos()` decide «ronda siguiente» con el
    nombre tal cual lo escribió #votaciones, antes de pasar por la inscripción, y en el octavo decía «MR STILL BALIN» y
    en la semi «mr still ballin🇮🇲». No eran el mismo, así que del octavo pasó BLITZ solo y Over (Mr Still Ballin) salió
    «revivido» y campeón «(R)» con 4.375. Con los nombres ya anotados es la misma regla de siempre —pasa quien aparece
    en una ronda posterior; de dos en una de dos, el que vuelve en la misma ronda perdió—, y vale sólo para lo que suma
    gente: nunca le saca un pase a nadie.
    ⚠️ La batalla con VOTO no se toca: ahí manda el veredicto, aunque otro de sus lados siga (es un revivido: DOS
    GENERACIONES VOL 2, FFA, 01/10/2026, «en una de tres manda el veredicto: pasa Six, no "pasan 2"»).
    ⚠️ Y el TERCER LUGAR no es «después» de las semis: lo juegan los que las perdieron.
    """
    orden = {r: E.ORDEN.index(r) for r in {b[0] for b in bats} if r in E.ORDEN}
    for i, b in enumerate(bats):
        if b[3] == 'veredicto' or b[0] not in orden:
            continue
        despues = {E.norm(x) for bb in bats if bb[0] != 'TERCER LUGAR' and orden.get(bb[0], -1) > orden[b[0]]
                   for x in bb[1]}
        pasan = [x for x in b[1] if E.norm(x) in despues]
        if len(pasan) == 2 and len(b[1]) == 2:
            misma = {E.norm(x) for bb in bats[i + 1:] if bb[0] == b[0] for x in bb[1]}
            rev = [x for x in pasan if E.norm(x) in misma]
            if len(rev) == 1:
                pasan = [x for x in pasan if x != rev[0]]
        antes = {E.norm(x) for x in ([b[2]] if b[2] else []) + list(b[4] or [])}
        if len(pasan) <= len(antes) or not antes <= {E.norm(x) for x in pasan}:
            continue
        if len(pasan) == 1:
            b[2], b[3], b[4] = pasan[0], 'ronda siguiente', []
        else:
            b[2], b[3], b[4] = None, 'pasan %d, no hay un ganador' % len(pasan), pasan
    return bats


def hallazgo_de_veredicto(V, h0, quien=None, conocidos=None):
    """La llave de #veredictos como un hallazgo más, con sus batallas ya resueltas (`res`). Ver `filas_de()`.

    Del organizador queda lo que la nombra —el servidor, el autor— y el nombre y la fecha del evento los pone el grupo.
    El texto es el de las batallas como se jugaron, con sus rondas: lo leen el plantel, el walk-in y el revivido.

    🔑 Y EL QUE PASA CON OTRO NOMBRE SE LLAMA COMO EN LA RONDA SIGUIENTE, como en `escuchar.resolver()`: en #votaciones
    Oasis también jugó octavos como «Park-Ji Sung🇰🇷». Con `quien` (`personas()`), si el ganador no está en la ronda
    siguiente con su nombre y UNA persona de esa ronda —que nadie de la suya explica por su nombre— es él, es ella.

    🔑 Y CADA NOMBRE, COMO SE ANOTÓ (`conocidos`, la canonización del lector: `escuchar.canonizador()`): en #votaciones
    dice «Kurlw🇦🇷» y la inscripción, «kurl 🇦🇷» —Jult—. Sin esto entraba como alguien nuevo.

    👥 SALVO EL MISMO NOMBRE CON OTRA BANDERA EN DOS BATALLAS DE LA MISMA RONDA (revisión del 20/11/2026): como en
    `filas_de()` con `separar`, ésos se quedan como los escribió #votaciones —la inscripción les cambiaba la bandera, y
    con ella quién es cada uno: la GG SANGRERAP 1 (FDS, 14/10, #521) por este camino volvía a dar UN «Abraham»— y no
    pasan a otro nombre. Lo demás de los homónimos (el nombre de la Lista de cada bandera y la pregunta) lo hace
    `filas_de()` sobre el texto que sale de acá, que los trae con su bandera. Medido el 20/11 sobre las 69 llaves de
    #veredictos del caché: hoy no hay ninguna así.

    🔑 Y «RONDA SIGUIENTE» SE VUELVE A MIRAR CON LOS NOMBRES YA ANOTADOS (`_ronda_siguiente()`, 19/11/2026)."""
    _c = E.canonizador(conocidos) if conocidos else None
    lineas, ult = [], None
    for r, lados, _g, _r, _p in V['batallas']:
        if r != ult:
            lineas.append('`[ %s ]`' % r)
            ult = r
        lineas.append(' 🆚 '.join('⌞%s⌝' % x for x in lados))
    _sv = codigo_servidor(V.get('g') or h0.get('guild'))[0]
    sep = {k for k, d in homonimos_de_ronda('\n'.join(lineas), _sv).items() if d['es'] != 'uno'}

    def _aparte(x):
        return bool(sep) and E.norm(E.HISTORIA.sub('', x or '')) in sep

    def c(x):
        return _c(x) if (_c is not None and x and not _aparte(x)) else x
    bats = [[r, [c(x) for x in lados], c(gan), razon, [c(x) for x in (pasan or [])]]
            for r, lados, gan, razon, pasan in V['batallas']]
    if _c is not None:
        _ronda_siguiente(bats)
    if quien is not None:
        idx = {r: E.ORDEN.index(r) for r in {b[0] for b in bats} if r in E.ORDEN}
        for b in bats:
            if not b[2] or b[0] not in idx or _aparte(b[2]):
                continue
            sig = [x for bb in bats if idx.get(bb[0], -1) > idx[b[0]] for x in bb[1]]
            if not sig or E.norm(b[2]) in {E.norm(x) for x in sig}:
                continue
            suya = {E.norm(x) for bb in bats if bb[0] == b[0] for x in bb[1]}
            cands = {x for x in sig if E.norm(x) not in suya and quien(b[2]) and quien(b[2]) & quien(x)}
            if len({E.norm(x) for x in cands}) == 1:
                nuevo = sorted(cands)[0]
                b[1] = [nuevo if x == b[2] else x for x in b[1]]
                b[2] = nuevo
    res = [E.Batalla((r, lados, gan, razon), pasan=pasan) if pasan else (r, lados, gan, razon)
           for r, lados, gan, razon, pasan in bats]
    # el texto, con los mismos nombres que las batallas: lo leen el plantel, el walk-in y el revivido
    lineas, ult = [], None
    for r, lados, _g, _r, _p in bats:
        if r != ult:
            lineas.append('`[ %s ]`' % r)
            ult = r
        lineas.append(' 🆚 '.join('⌞%s⌝' % x for x in lados))
    return dict(h0, texto='\n'.join(lineas), res=res, canal_id=V['canal'], msg_id=V['id'],
                cuando=_iso_de(V['pub']), editado=_iso_de(V['ed']), menciones={}, veredicto=True)


def ya_contestada(ev, sv, fecha, ronda, lados):
    """Lo que ✅ Decidir ya sabe de esa batalla: el ganador, `''` si no se jugó, o `None` si nadie la contestó (o si no se
    puede leer). Con la misma clave que la pregunta (`decidir.detalle_batalla()`, con los lados como se leen en la llave),
    así encuentra la respuesta aunque la persona hoy tenga otro nombre. Ver «LO QUE UNA PERSONA YA CONTESTÓ» en
    `filas_de()`."""
    try:
        import decidir as DEC
        return DEC.decision_batalla(DEC.detalle_batalla(ev, sv, fecha, ronda, lados))
    except Exception:                                    # noqa: BLE001
        return None


def nombre_visible(lado, ids):
    """`[<@750…>🇪🇨]` -> `ricardflex 🇪🇨`: la mención, con su nombre.

    🔴 MARRUECOS EN VENTA escribe sus octavos SÓLO con menciones, y la
    pregunta de ✅ Decidir decía `<@750718442050551858>🇪🇨 vs <@458…>🇺🇾`:
    para contestarla había que ir a buscar a mano quién era cada uno. El
    nombre que va es el del padrón, si esa cuenta está; si no, el de Discord.
    """
    def _n(m):
        ns = (ids or {}).get(m.group(1)) or []
        return ' %s ' % (ns[0] if ns else '@' + m.group(1))
    s = re.sub(r'\s+', ' ', E.MENCION.sub(_n, str(lado or ''))).strip()
    # el nombre del padrón ya trae su bandera: `tormen 🇳🇮 🇳🇮` va una vez
    return re.sub('([\U0001F1E6-\U0001F1FF]{2})(?:\\s*\\1)+', r'\1', s)


def _lado_decidido(gano, lados):
    """El lado de hoy que ✅ Decidir dio por ganador, aunque se haya guardado escrito de otra manera."""
    return next((x for x in lados if E.norm(x) == E.norm(gano)), gano) if gano else gano


#: Con este plantel `motor.escala_de()` ya da la escala más alta.
LADOS_16 = 16


def plantel(texto, ids=None):
    """El conjunto de competidores de TODAS las rondas, normalizado.

    🔴 ERA SOLO LA PRIMERA RONDA, Y ESO ROMPIA EL CASO QUE `agrupar()`
    EXISTE PARA RESOLVER. Dlx: *«a veces eliminan las llaves x error
    pero lo vuelven a poner»*, y lo que se repostea suele ser la
    version **con la ronda que faltaba**. Mirando solo la primera, esa
    ronda nueva **reemplaza** el plantel entero: medido con un caso de
    cuatro, el parecido entre la llave y su propia repostada caia a
    **0,20** y las dos entraban como eventos distintos.

    ⚠️ LA UNION NO JUNTA NADA QUE ANTES ESTUVIERA SEPARADO. El miedo
    razonable es que dos eventos del mismo servidor, con los mismos
    habitues, se fusionen. Medido sobre las 25 llaves vivas del
    21/09/2026:

        primera ronda      25 llaves -> 25 grupos
        todas las rondas   25 llaves -> 25 grupos

    Mismo resultado, y el plantel mediano sube de 12 a 13. O sea que la
    primera ronda ya traia casi todo el mundo y la union agrega margen
    sin costo.

    ⚠️ LOS EQUIPOS SE PARTEN. `Jetix 🇦🇷 + Arez 🇪🇨` son dos personas, y
    contarlo como una sola cambia el parecido.

    🔴 UN LADO ENTERO ES UN COMPETIDOR AUNQUE TENGA UNA SOLA LETRA. El
    corte de dos letras es para los PEDAZOS que salen de partir un
    equipo —ahí una letra suelta es basura—, pero se aplicaba también a
    un lado entero, y hay un rapero que se llama `7`. Y este conjunto no
    es sólo una huella: `len()` de él es `participantes`, que es lo que
    elige la escala de puntos (`motor.escala_de`). Medido el 24/09/2026:
    DESGRACIAS EN TOKYO VOL.12 tuvo 16 personas —cuatro batallas de
    cuatro en cuartos—, se contaban 15, y el evento entero cobraba con
    la escala 8-15 en vez de 16+.

    🔴 Y EL PARÉNTESIS SE SACA ANTES DE PARTIR, como en `equipos.py`.
    `gekto(chianluka+makma)` partido por `+` daba `gektochianluka` y
    `makma)`: una «persona» que no existe. Medido el 24/09/2026: ELRAP
    FECHA 6 contaba **34** y eran 27 lados limpios —siete de basura—, y
    EL RAP FECHA 5 contaba 29 con `agusyinn` y `neopollo`. Ninguno cambió
    de escala, pero con 15 reales y una basura un evento cobra 16+. La
    guía (Parte 1, §2) lo llama *«el paso que más se arruina»*.

    ⚠️ LO DE ADENTRO SÍ CUENTA, SI ES ALGUIEN NUEVO. Quien aparece sólo
    entre paréntesis estuvo en la llave —`hassan(tam)`: tam perdió con
    Hassan—, pero muchas veces es otra forma de escribir a alguien que ya
    tiene su lado: `blody` es `bloody`, `pollo` es `pollo sport`. Entra
    sólo si no se parece a nadie ya contado.
    """
    from equipos import _PAREN
    out, adentro, mencionados = set(), set(), set()
    for _ronda, bats in E.rondas_de(texto):
        # 🧩 «Ganador semifinal 1» no compitió (19/12/2026): el #795 contaba 14 raperos y eran 9
        cupos = NB.codigos_de_ronda([n for b in bats for n in b])
        for b in bats:
            for n in b:
                if es_casillero(n) or NB.llano(n) in cupos:
                    continue
                # 🔴 UNA MENCIÓN ES ALGUIEN, AUNQUE `norm()` LA BORRE.
                # MARRUECOS EN VENTA escribió sus octavos sólo con `<@…>` y
                # el plantel contaba a los ocho de cuartos: 8 personas, la
                # escala 8-15, cuando jugaron unas 20 (y la guía dice 16+).
                # Se cuenta por su nombre —el del padrón o el de Discord—
                # para no contarla dos veces si la ronda siguiente la
                # escribe con letras.
                # 🔴 Y CON TODOS SUS NOMBRES, NO SÓLO EL PRIMERO. El primero
                # es el de la Lista o el de Discord, y la ronda siguiente la
                # escribe como le parece: en esa misma MARRUECOS, Oasis es
                # «PARK JI-SUNG» en cuartos y `$$hulio↑ ElDojo` es SHULIOT.
                # Comparando sólo el primero se contaban dos veces: 22 donde
                # hubo 20 (28/09/2026). Con 15 reales y un doble, la escala
                # pasa de 8-15 a 16+ y cambian los puntos de todo el evento.
                if not E.norm(_PAREN.sub('', n)) and E.MENCION.search(n):
                    for did in E.MENCION.findall(n):
                        ns = [E.norm(x) for x in (ids or {}).get(did) or []]
                        ns = tuple(k for k in ns if len(k) >= 2)
                        mencionados.add(ns or ('id' + did,))
                    continue
                # ⚠️ EL POKEMON NO SUMA AL PLANTEL (guía, §2 regla 3): no
                # peleó. Va primero porque su marca `(P)` es un paréntesis.
                n = E._sin_pokemon(n)
                for x in _PAREN.findall(n):
                    for p in re.split(r'[+,/&]', x.strip('()（）')):
                        if len(E.norm(p)) >= 2:
                            adentro.add(E.norm(p))
                # 👥 y el `&` (01/12/2026): «R-flow & Panchok» son dos. Contado como uno, el DUPLAZO de WOF (#703, 16
                # personas en 8 duplas) daba 14 y cobraba con la escala 8-15 (ver `sheet/equipos.py`, SEPS)
                # 🪪 y «Juancito//MCO» es uno con sus dos nombres (#841): la barra doble no separa
                partes = re.split(r'[+,&]|(?<!/)/(?!/)|\s-\s', _PAREN.sub('', n))
                for parte in partes:
                    k = E.norm(parte)
                    if len(k) >= 2 or (k and len(partes) == 1):
                        out.add(k)
    # 🎃 CON 16 LADOS LA ESCALA YA ES LA MÁS ALTA y lo de adentro sólo puede inflar el número que ve la gente. La 19 CUP
    # HALLOWEEN (DDF, #552) escribe el disfraz entre paréntesis —«MaYeuTyK (condon usado)»— y contaba 26 donde jugaron
    # 16; lo mismo «Dyzz (te amo nc)» en la #517 (05/11/2026). Por debajo de 16 sí importa: decide la escala
    for k in sorted(adentro - out) if len(out) < LADOS_16 else ():
        if not (E._parecido(k, list(out)) or any(
                min(len(k), len(c)) >= 4 and (c.startswith(k) or k.startswith(c))
                for c in out)):
            out.add(k)
    def _ya(k):
        return k in out or E._parecido(k, list(out)) or any(
            min(len(k), len(c)) >= 4 and (c.startswith(k) or k.startswith(c))
            for c in out)

    for ns in sorted(mencionados):
        if ns[0].startswith('id') and len(ns) == 1:
            out.add(ns[0])
        elif not any(_ya(k) for k in ns):
            out.add(ns[0])
    # 🔑 LA FASE DE UNA NAVE DE FUNA ES DE TODOS: los que cayeron no aparecen
    # en ninguna batalla y son la mayoría del evento (ver `escuchar.funa_de()`)
    for n, _cayo in E.funa_de(texto) or ():
        k = E.norm(n)
        if k and not _ya(k):
            out.add(k)
    # ⚽ y la de una FASE DE GRUPOS, igual (ver `escuchar.grupos_de()`)
    for _g, n, _pasa in E.grupos_de(texto) or ():
        k = E.norm(n)
        if k and not _ya(k):
            out.add(k)
    return out


def filas_funa(filas, fu, texto, base):
    """Las filas de una NAVE DE FUNA: la fase, la final que dice el podio y el tercero.

    🔑 Dlx, 29/09/2026, con tres llaves de ejemplo: la fase es una lista con ❌
    en los que cayeron —por reacciones de Discord, una por ronda de beats— y
    *«lo que sigue está a disposición del organizador»*: final de dos o de
    tres, a veces semis, y el podio (CAMPEÓN / SUBCAMPEÓN / TERCER LUGAR, o
    🥇 🥈 🥉).

      · cada uno que cayó en la fase: una fila `fase de eliminación` con el
        lado que pasa VACÍO —como el grupo del filtro donde no pasó nadie—,
        y el motor los paga juntos (empatan: la llave no dice el orden);
      · sin ❌ en la lista (Anything Goes Vol.15), cayeron todos los que no
        llegaron a la final;
      · la final de TRES se rehace con el podio: campeón contra subcampeón
        (sin duelo, porque fue de tres) y el tercero aparte; la de dos que no
        dice campeón toma el del podio (`🥇 tam`);
      · quien quedó en pie sin llegar a la final (Sombra, en la del 15/5) es
        el tercero si el podio no nombra a otro.

    `base`: los campos de todas las filas (evento, servidor, fecha,
    participantes). Devuelve `(filas, resuelta)`: `resuelta` si la final
    recién ahora tiene campeón, para sacar la duda de «no dice campeón».
    """
    k = lambda x: E.norm(E.HISTORIA.sub('', x or ''))       # noqa: E731
    pl = E.plano(texto or '')
    med = E.medallas_de(texto)
    m = E.SUBCAMPEON.search(pl)
    sub_l = m.group(1) if m else med.get(2)
    ter = next((x for x in E.TERCERO.finditer(pl)
                if E.norm(E.MENCION.sub('', x.group(1)))), None)
    ter_l = ter.group(1) if ter else med.get(3)

    def _cual(linea, entre):
        """El de `entre` que nombra el renglón del podio, si es uno solo. Y si no, el único muy parecido: el podio de LA
        SUPERVIVENCIA dice «park jing sun» por PARK JI SUNG (05/11/2026)."""
        kl = k(linea)
        c = [x for x in entre if kl and k(x) and (k(x) == kl or kl.startswith(k(x)))]
        if not c and kl:
            import difflib
            c = [x for x in entre if k(x) and difflib.SequenceMatcher(None, kl, k(x)).ratio() >= 0.8]
        return c[0] if len(c) == 1 else None

    finales = [f for f in filas if (f.get('ronda') or '').lower() == 'final']
    if finales:
        lados_fin = []
        for f in finales:
            for x in (f.get('ladoA'), f.get('ladoB')):
                if x and k(x) not in [k(y) for y in lados_fin]:
                    lados_fin.append(x)
        camp = next((f.get('ganador') for f in finales if f.get('ganador')), None)
    else:
        # la final sin campeón escrito no dejó fila: sus lados, de la llave
        fin = [b for r, bs in E.rondas_de(texto or '') if r == 'FINAL' for b in bs]
        lados_fin = [E._sin_marcas(x) for x in fin[-1]] if len(fin) == 1 else []
        camp = _cual(med.get(1), lados_fin)
    resuelta, tercero = False, None
    marcas = any(c for _n, c in fu)
    # 🏅 SÓLO EL PODIO, SIN UNA BATALLA (LA SUPERVIVENCIA DEL MÁS FUERTE, FFA, 05/11/2026): la fase con 💀 en los que cayeron
    # y abajo 🥇 🥈 🥉 🏅. Dlx, 09/11: *«puede ser parecido a NAVE DE EXTERMINACIÓN»*: paga como ella, con el podio. Sin
    # batalla de verdad, así que ninguna va a `1v1` («podio» en la nota)
    solo_podio = False
    if not finales and not lados_fin and marcas and med.get(1) and med.get(2):
        pie = [n for n, c in fu if not c]
        c1 = _cual(med.get(1), pie)
        c2 = _cual(med.get(2), [x for x in pie if x != c1]) if c1 else None
        if c1 and c2:
            filas.append(dict(base, ronda='final', ladoA=c1, ladoB=c2, ganador=c1,
                              notas='podio: final sin batalla en la llave'))
            camp, lados_fin, solo_podio, resuelta = c1, [c1, c2], True, True
    if solo_podio:
        pass
    elif camp and len(lados_fin) == 3:
        sub = _cual(sub_l, [x for x in lados_fin if k(x) != k(camp)])
        otros = [x for x in lados_fin if k(x) not in (k(camp), k(sub or ''))]
        if sub and len(otros) == 1:
            # la final de tres, con el podio: campeón contra subcampeón y el
            # tercero aparte. Sin duelo: fue de tres.
            filas = [f for f in filas if f not in finales]
            filas.append(dict(base, ronda='final', ladoA=camp, ladoB=sub, ganador=camp,
                              notas='triple (3 bandas); nave de funa: el podio dice el orden'))
            tercero, resuelta = otros[0], not finales
    elif camp and len(lados_fin) == 2 and not finales:
        otro = next(x for x in lados_fin if k(x) != k(camp))
        filas.append(dict(base, ronda='final', ladoA=camp, ladoB=otro, ganador=camp, notas=''))
        resuelta = True
    arriba = {k(x) for f in filas for x in (f.get('ladoA'), f.get('ladoB'), f.get('ganador')) if x}
    arriba |= {k(x) for x in lados_fin}
    hay_ter = any((f.get('ronda') or '').lower() in ('tercer lugar', 'tercer puesto') for f in filas)
    sueltos = [n for n, c in fu if not c and k(n) not in arriba] if marcas else []
    if tercero is None and not hay_ter and camp:
        tercero = _cual(ter_l, sueltos) if ter_l else (sueltos[0] if len(sueltos) == 1 else None)
    if tercero is not None and not hay_ter:
        # 🏅 y el cuarto, si el podio lo nombra: pierde el tercer puesto (sin batalla, como el tercero)
        cuarto = _cual(med.get(4), [x for x in sueltos if k(x) != k(tercero)]) if med.get(4) else None
        filas.append(dict(base, ronda='tercer lugar', ladoA=tercero, ladoB=cuarto or '', ganador=tercero,
                          notas='podio: tercer puesto sin batalla en la llave'))
        arriba.add(k(tercero))
        if cuarto:
            arriba.add(k(cuarto))
    # 🎤 SÓLO UN CYPHER: nadie cayó, no hay final ni podio (Dlx, 09/11/2026: *«si es sólo CYPHER que sea sólo
    # participación»*). Cada uno cobra lo mínimo del evento, como el filtro donde no pasa nadie
    if not marcas and not finales and not lados_fin and not med:
        return [dict(base, ronda='filtros', ladoA='', ladoB=n, ganador='', notas='cypher: sólo participación')
                for n, _c in fu], False
    caen = [n for n, c in fu if c] if marcas else [n for n, _c in fu if k(n) not in arriba]
    pasan = len(fu) - len(caen)
    # 🔑 y en qué ronda cayó, si la llave lo dice («ELIMINADO #3», NAVE DE EXTERMINACIÓN, 03/10/2026): va en la nota
    # para que la página lo muestre ronda por ronda (`llaves_web`). Los puntos no cambian: la fase sigue empatada
    rnd = {k(n): r for (n, _c), r in zip(fu, E.funa_rondas(texto) or ()) if r}
    for n in [x for x in sueltos if k(x) not in arriba] + caen:
        if k(n) in arriba:
            continue
        filas.append(dict(base, ronda='fase de eliminación', ladoA='', ladoB=n, ganador='',
                          notas='nave de funa: %s (%d en la fase, pasan %d)'
                          % ('quedó en pie' if n in sueltos else
                             'cayó en la ronda %d' % rnd[k(n)] if k(n) in rnd else 'cayó', len(fu), pasan)))
    return filas, resuelta


def _sup(con_podio):
    """La prueba de LA SUPERVIVENCIA (podio sin batallas) y la del cypher solo, para el self-check."""
    t = ('`[ORDEN DEL CHYPHER]`\n# ANA 💀\n# BETO\n# CIRO 💀\n# DANI 🏅 **4to lugar**\n# EVA\n# FEDE\n# GUS 💀\n\n'
         '🥇 : fede\n🥈 : betto\n🥉 : eva\n🏅 :dani') if con_podio else '[ CYPHER ]\n# ANA\n# BETO\n# CIRO\n# DANI\n# EVA\n'
    fu = E.funa_de(t)
    fs, _r = filas_funa([], fu, t, {'evento': 'X', 'servidor': 'FFA', 'fecha': '05/11', 'participantes': len(fu or [])})
    if not con_podio:
        return len(fs) == 5 and all(f['ronda'] == 'filtros' and not f['ladoA'] and not f['ganador'] for f in fs)
    por = {f['ronda']: f for f in fs}
    return ((por['final']['ganador'], por['final']['ladoB']) == ('FEDE', 'BETO')
            and (por['tercer lugar']['ganador'], por['tercer lugar']['ladoB']) == ('EVA', 'DANI')
            and all('podio' in f['notas'] for f in fs if f['ronda'] in ('final', 'tercer lugar'))
            and sorted(f['ladoB'] for f in fs if f['ronda'] == 'fase de eliminación') == ['ANA', 'CIRO', 'GUS'])


def repetidos_en_la_primera(texto):
    """Cuántos lugares de la primera ronda ocupa alguien que ya estaba en ella.

    Es lo que le falta al plantel —que cuenta nombres DISTINTOS— para ser el
    formato de la llave: el que revive aparece dos veces en la misma ronda (la
    guía, §3.7) y ocupa dos lugares. Dlx, 28/09/2026: *«en sí el formato es
    de 16»*. Sólo la primera ronda: ahí están todos los lugares de la llave.
    """
    rs = E.rondas_de(texto or '')
    # 🔴 EN LA DOBLE LA PRIMERA RONDA PUEDE SER LA LLAVE DE GANADORES ENTERA («WINNER BRACKET», PLEXKITS), y ahí cada
    # uno aparece una vez por batalla que gana: la de 8 contaba 14 y la página decía «14 raperos». Nadie revive en una
    # doble —para eso está la llave de perdedores—, así que no hay lugar doble que contar
    if not rs or E.es_doble(rs):
        return 0
    vistos, extra = set(), 0
    for b in rs[0][1]:
        for lado in b:
            for m in (E._miembros(lado) or [lado]):
                k = E.norm(E.HISTORIA.sub('', m))
                if not k:
                    continue
                if k in vistos:
                    extra += 1
                vistos.add(k)
    return extra


def faltan_en_equipos(texto):
    """Cuántas personas no cuenta el plantel porque la llave nombra a un equipo con UN nombre.

    🔑 DESGRACIAS EN TOKYO VOL 16 2VS2 (FFA, 28/09/2026): siete lados son
    parejas —«[JOTA P + IGUANA]»— y uno es «[TEAM VENECIA 🇲🇦🇻🇪]», dos
    personas con nombre de equipo. El plantel contaba 15 y el formato es de 16
    (8 parejas): con 15 la escala bajaba de «16+» a «8-15» para todos. Es la
    misma regla que `repetidos_en_la_primera()`: la escala sale del FORMATO.

    ⚠️ SÓLO SI LOS DEMÁS LADOS DE LA PRIMERA RONDA SON TODOS DEL MISMO TAMAÑO
    (2, 3…) y son la gran mayoría: en un MULTIVERSE (2v2, 1v3, 8v1) el que va
    solo va solo, y en un 1vs1 no hay equipos.
    """
    solos, k = equipos_con_nombre(texto)
    return len(solos) * (k - 1) if solos else 0


def equipos_con_nombre(texto):
    """Los lados de la primera ronda que son un equipo escrito con UN nombre.

    `([lado tal cual…], cuántos son)`, o `([], 0)`. La regla es la de
    `faltan_en_equipos()`, que la usa para contar: en una llave de parejas
    (o de tríos), el lado de un solo nombre es un equipo con nombre.
    """
    rs = E.rondas_de(texto or '')
    if not rs:
        return [], 0
    tams, solos = [], []
    for b in rs[0][1]:
        for lado in b:
            ms = [m for m in (E._miembros(lado) or [lado]) if E.norm(E.HISTORIA.sub('', m))]
            if ms:
                tams.append(len(ms))
                if len(ms) == 1:
                    solos.append(lado)
    grandes = [t for t in tams if t >= 2]
    if not grandes or len(set(grandes)) != 1 or not solos or len(grandes) < 3 * len(solos):
        return [], 0
    return solos, grandes[0]


#: cuánto antes de la llave vale una inscripción para decir quién es un equipo
EQUIPO_INSC_H = 36
#: «Me tiene sin cuidado🇯🇲🔥(PARIA+KRAVITZ)» · «TEAM X: A + B» · «TEAM X = A y B»
_INSC_EQUIPO = re.compile(r'^(?P<nom>[^(:=\uff08]{2,60}?)\s*(?:[(\uff08](?P<par>[^()\uff08\uff09]+)[)\uff09]'
                          r'|[:=]\s*(?P<pos>.+))\s*$')
#: 🔑 «(El terror de tu waa) bna🇦🇫 + neo🇦🇫» (FFA, #512, 24/10/2026): el nombre entre paréntesis ADELANTE y quiénes
#: son después. Medido sobre las 4.000 inscripciones guardadas: 4 renglones empiezan con «(…)» y éste es el único que
#: nombra a dos o más después —«(Nxuz + tayo)🇵🇪», «(Aarón El arte🇮🇲)» y «(separados)» no nombran a nadie afuera—, y
#: los dos o más los pide `integrantes_inscritos()`
_INSC_EQUIPO_ANTES = re.compile(r'^[(\uff08](?P<nom>[^()\uff08\uff09]{2,60})[)\uff09]\s*(?P<pos>.+?)\s*$')
#: cuánto se tiene que parecer el nombre del equipo en la inscripción al de la llave (`_mismo_equipo()`; #512: 0,966)
EQUIPO_PARECIDO = 0.85
_INSC_T = [None]


def _mismo_equipo(a, b):
    """Si dos nombres de equipo YA NORMALIZADOS son el mismo, con un typo de por medio.

    🔴 #512 (FREESTYLE FOR ALL ESPECIAL 1800 2v2, FFA, 24/10/2026): la llave dice «EL TERROR DE TU WA 🇦🇷» y la cuenta
    de BNA lo había anotado 45 minutos antes como «(El terror de tu waa)». Comparando exacto no eran el mismo, y el
    equipo CAMPEÓN quedó «Sin integrantes»: sus 10.000 no los cobró nadie y la nota del evento puso de MVP a un equipo.

    ⚠️ ES UN PARECIDO DE CADENA (`difflib`), NO `parecido()`: ése mide conjuntos (Jaccard) y acá lo que cambia es una
    letra. Y con dos frenos, porque un nombre de equipo parecido puede ser OTRO equipo de la misma noche:
      · desde 6 letras: en un nombre corto una letra ya es otro nombre;
      · con los mismos números: «LOS PIBES 1» y «LOS PIBES 2» se parecen 0,89 y son dos equipos.
    """
    if a == b:
        return True
    if min(len(a), len(b)) < 6 or re.sub(r'\D', '', a) != re.sub(r'\D', '', b):
        return False
    import difflib
    return difflib.SequenceMatcher(None, a, b).ratio() >= EQUIPO_PARECIDO


def _persona_unica(nombre):
    """La persona de la Lista que es `nombre` por su nombre o un AKA, SIN MIRAR LA BANDERA; `None` si no es de una sola.

    Las mismas reglas que `personas()`: un nombre de dos personas de la Lista no es de ninguna, y los de 1 y 2 letras
    no se reconocen salvo los que dijo Dlx (`_cortos_a_mano()`).
    """
    k = E.norm(E.HISTORIA.sub('', nombre or ''))
    if not k or (len(k) < 3 and k not in _cortos_a_mano()):
        return None
    idx, lista = _personas_base()
    ps = set(idx.get(k) or ()) & lista
    return next(iter(ps)) if len(ps) == 1 else None


def _instante(x):
    """Un ISO de Discord o de `anuncios.json` -> datetime UTC sin zona, o None."""
    import datetime as _dt
    try:
        d = _dt.datetime.fromisoformat(str(x or '').replace('Z', '+00:00'))
    except ValueError:
        return None
    return d.replace(tzinfo=None) if d.tzinfo is None else \
        d.astimezone(_dt.timezone.utc).replace(tzinfo=None)


def integrantes_inscritos(equipo, sv, cuando=None, inscripciones=None, otros_equipos=()):
    """Con quiénes se anotó un equipo, según su inscripción; `[]` si no se sabe.

    🔑 «Me tiene sin cuidado🇯🇲🔥(PARIA+KRAVITZ)» (FFA, 25/09/2026): el nombre
    del equipo y, entre paréntesis o después de `:`, quiénes son. Sólo del
    mismo servidor y de las `EQUIPO_INSC_H` horas antes de la llave: un
    nombre de equipo es de ESE evento (Dlx: *«solo un equipo creado x este
    evento»*), y otra noche el mismo nombre puede ser otra gente.

    🔑 Y TAMBIÉN «(NOMBRE) A + B», con el nombre del equipo con un typo (#512,
    FFA, 24/10/2026: «(El terror de tu waa) bna🇦🇫 + neo🇦🇫» es la inscripción
    de «EL TERROR DE TU WA 🇦🇷»). Ver `_INSC_EQUIPO_ANTES` y `_mismo_equipo()`.
    ⚠️ El nombre igual gana al parecido; si dos inscripciones se parecen al
    nombre y dicen gente distinta, no se elige: `[]`; y un parecido que es
    EXACTAMENTE otro equipo de la misma llave (`otros_equipos`, las claves
    `E.norm`) es la inscripción de ése: «LAS INVENCIBLES» no se queda con la
    de «LOS INVENCIBLES» (0,929), que son otra gente.

    🔴 LOS INTEGRANTES VAN COMO LOS ESCRIBIERON, CON SU BANDERA (20/11/2026).
    Hubo un paso que los pasaba a su nombre de la Lista sin mirar la bandera, y
    corría ANTES de las dos reglas de Dlx que leen el nombre como se escribió:
    `otro_en_servidor()` (03/10, «8. A 9. A») y `por_bandera()` (12/11). Con él,
    «(AGUSTIN + Tito)» en DDF cobraba Agus y no EIDP, y «CARLOS🇪🇨» en FFA
    Carlos 🇲🇽 y no Carlosss: siete identidades de la bandera y tres alias por
    servidor que se perdían. Y #512 no lo necesitaba: el motor ya resuelve
    «bna🇦🇫» como BNA y «neo🇦🇫» como Neo.
    """
    k = E.norm(E.HISTORIA.sub('', equipo or ''))
    if not k:
        return []
    parecidos = []
    if inscripciones is None:
        if _INSC_T[0] is None:
            try:
                with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as f:
                    _INSC_T[0] = (json.load(f) or {}).get('inscripciones') or []
            except (OSError, ValueError):
                _INSC_T[0] = []
        inscripciones = _INSC_T[0]
    import datetime as _dt
    t0 = _instante(cuando)
    for x in inscripciones:
        if (x.get('servidor') or '') != sv:
            continue
        if t0 is not None:
            ti = _instante(x.get('cuando'))
            if ti is None or not (t0 - _dt.timedelta(hours=EQUIPO_INSC_H) <= ti <= t0 + _dt.timedelta(hours=6)):
                continue
        for renglon in str(x.get('texto') or '').splitlines():
            m = _INSC_EQUIPO.match(renglon.strip()) or _INSC_EQUIPO_ANTES.match(renglon.strip())
            if not m or not _mismo_equipo(E.norm(m.group('nom')), k):
                continue
            # ⚠️ el parecido que es EXACTAMENTE otro equipo de esa llave es la inscripción de ése, no un typo de éste
            if E.norm(m.group('nom')) != k and E.norm(m.group('nom')) in otros_equipos:
                continue
            ms = [p.strip() for p in re.split(r'[+,&/]|\s+y\s+', m.groupdict().get('par') or m.group('pos') or '')
                  if E.norm(p)]
            if len(ms) < 2:
                continue
            if E.norm(m.group('nom')) == k:
                return ms
            parecidos.append(ms)
    # parecidos que dicen gente distinta: no se elige entre dos equipos
    if parecidos and len({tuple(sorted(E.norm(p) for p in ms)) for ms in parecidos}) == 1:
        return parecidos[0]
    return []


#: ➖ el guion entre los dos de una pareja escrita sin «+», con espacios o sin ellos (`integrantes_por_guion()`)
_GUION = re.compile(r'\s*[-–—]\s*')


def integrantes_por_guion(nombre, sv=''):
    """👥 Los integrantes de un equipo que la llave escribe con GUION, como los escribe, o `[]`.

    🔴 #492 (LA ISLA DE OKINAWA V.2, FFA, 19/10/2026): el 2v2 escribe la pareja «223🇦🇹-LIBERIA🇦🇪», y como el guion no
    separa (`equipos.SEPS`) quedó «Sin integrantes»: la semifinal —5.250, es un 16+— no la cobró nadie, cuando «223»
    es Six en FFA (Dlx, `por_servidor` de `akas_a_mano.json`) y Liberia está en la Lista. Y la 2v2 1 (#621, FDS,
    25/09) escribe «last 🏳️‍⚧️ - Leyenda x5 🇦🇷:»: LAST y Leyenda («Leyenda x5» es su AKA).

    ⚠️ SÓLO SI TODAS LAS PIEZAS SON ALGUIEN, como `motor.juntos()`: «YIN - SON 🇺🇸» (#491, ACAD, 19/10) es UNA persona
    —Dlx la dio de alta así, «nuevo: queda con este nombre»— y ni «YIN» ni «SON» son de la Lista; «Leonar-T», «VALLES-T»
    o «Millonari-O» tampoco se parten, porque «T» y «O» no son nadie. Alguien es quien dice `_persona_unica()` —la Lista
    y los AKAs, uno solo, sin los de 1 y 2 letras— o un nombre que Dlx dijo de quién es EN ESE servidor (`sv`). Y dos
    piezas de la misma persona no son una pareja. Un nombre que ya es de alguien, entero, no se toca.

    ⚠️ LAS PIEZAS VAN COMO LAS ESCRIBE LA LLAVE, CON SU BANDERA, y no con el nombre de la Lista (como la inscripción del
    #512): lo que viene después —`otro_en_servidor()`, `por_bandera()`, el motor— las resuelve como a cualquier integrante
    escrito con «+», y la bandera es lo que `por_bandera()` mira: en la #527 (FDS) «sosa🇺🇾» es .SosaATR y no Sosa 🇦🇷.
    """
    s = re.sub(r'\s+', ' ', E.HISTORIA.sub('', str(nombre or ''))).strip()
    if not s or _persona_unica(s):
        return []
    piezas = [p.strip().rstrip(':;,').strip() for p in _GUION.split(s)]
    if len(piezas) < 2 or not all(E.norm(p) for p in piezas):
        return []
    m = (_otros_por_servidor().get(sv) or {}) if sv else {}
    quienes = []
    for p in piezas:
        a = m.get(E.norm(p))
        q = (_persona_unica(a) or 'sv:%s' % E.norm(a)) if a else _persona_unica(p)
        if not q:
            return []
        quienes.append(q)
    return piezas if len(set(quienes)) == len(quienes) else []


def marcar_equipos(filas, textos=(), cuando=None, inscripciones=None, decidir=None):
    """El equipo que la llave nombra con UN nombre: cobran sus integrantes, o nadie.

    🔴 «TEAM VENECIA 🇲🇦 🇻🇪» (FFA, DESGRACIAS EN TOKYO VOL 16 2VS2, 28/09/2026)
    entró como UNA persona y cobró la semifinal entera de su pareja: 5.250
    puntos, tarjetas y un lugar en el ranking para alguien que no existe.
    Dlx, 29/09: *«debería reconocer los integrantes del equipo; si no se
    puede, ya fue. Pero TEAM VENECIA no es un participante, es un equipo…
    no una crew ojo… solo un equipo creado x este evento»*.

    Quiénes son, en este orden:
      1. lo que Dlx dijo (`decidir.integrantes_equipo()`);
      2. su inscripción (`integrantes_inscritos()`), si nombra a tantos
         como el formato y ninguno juega además en otro lado de la llave
         —ME TIENE SIN CUIDADO (VOL.13) se anotó como PARIA + KRAVITZ, y la
         llave los pone también como pareja aparte: eso no se adivina—;
      3. el guion del propio nombre, si cada pieza es alguien
         (`integrantes_por_guion()`: «223🇦🇹-LIBERIA🇦🇪», #492), con las
         mismas dos reglas que la inscripción.
    Con integrantes, el lado pasa a ser ellos (`Equipo: nombre` en la nota)
    y cada uno cobra su parte —también en el `cobra:` de la nota, que nombra
    el lado entero—. Sin integrantes, el lado queda como lo
    escribió la llave con `Sin integrantes: lado`: el motor no le paga a
    nadie ni lo trata como un nombre desconocido (`motor.nadie`).

    ⚠️ Corre DOS veces por llave: sobre lo leído y sobre lo que sumó ✅ Decidir
    (`equipos_de_lo_decidido()`). Lo ya marcado no cambia la segunda vez.

    Devuelve `(filas, [(evento, servidor, fecha, equipo, [integrantes], por_qué)])`.
    """
    equipos = {}
    for t in textos:
        solos, n = equipos_con_nombre(t)
        for lado in solos:
            equipos.setdefault(E.norm(E.HISTORIA.sub('', lado)), (lado, n))
    if not filas:
        return filas, []
    if decidir is None:
        try:
            import decidir as DEC
            decidir = DEC.integrantes_equipo
        except Exception:                                # noqa: BLE001
            decidir = lambda *a: None
    # 🔑 Y EL EQUIPO QUE YA SE SABE QUIÉNES SON, EN CUALQUIER FORMATO (05/11/2026). `equipos_con_nombre()` sólo mira las llaves
    # de parejas o de tríos, y en un MULTIVERSE (2v2, 1v3, 8v1) no hay tamaño de donde deducir nada: «Ed, Edd y Eddy»
    # tenía sus integrantes decididos desde el 22/10 («somos yo, tam y tenor», Provenza, vía Dlx) y la decisión no se
    # miraba nunca. El campeonato de la qcyo rapeen 2 (#497) siguió en dos personas que no existen, «Ed» y «Edd y Eddy»
    f0 = filas[0]
    decididos = set()
    for f in filas:
        for campo in ('ladoA', 'ladoB', 'ganador'):
            v = f.get(campo) or ''
            k = E.norm(E.HISTORIA.sub('', v))
            if k and k not in decididos and decidir(f0.get('evento') or '', f0.get('servidor') or '', f0.get('fecha') or '',
                                                    re.sub(r'\s+', ' ', E.HISTORIA.sub('', v)).strip()) is not None:
                decididos.add(k)
                equipos.setdefault(k, (v, 0))
    if not equipos:
        return filas, []
    # quién juega en OTRO lado de la llave: si la inscripción dice que el
    # equipo son ellos, la llave se contradice
    otros = set()
    for t in textos:
        for _r, bats in E.rondas_de(t):
            for b in bats:
                for lado in b:
                    for m in E._miembros(lado):
                        otros.add(E.norm(E.HISTORIA.sub('', m)))
    # 🔑 y por PERSONA, no sólo por cómo está escrito: la inscripción y la llave pueden nombrar a la misma persona de
    # dos formas —«TEAM VENECIA: BNA + Rudo» anotado, y «[HINJKYBESUK + NC]» en la llave, que es un AKA de BNA—
    otros_p = {p for p in (_persona_unica(o) for o in otros) if p}

    def _en_otro_lado(m):
        return E.norm(E.HISTORIA.sub('', m)) in otros or (_persona_unica(m) or '') in otros_p
    # ⚠️ QUIEN JUEGA SOLO NO ES UN EQUIPO: en un 2VS2 al que no le vino la
    # pareja, el lado de un nombre es una PERSONA del padrón o de los AKAs, y
    # cobra como siempre
    try:
        personas = E._personas()
    except Exception:                                    # noqa: BLE001
        personas = set()
    equipos = {k: v for k, v in equipos.items() if k not in personas or k in decididos}
    if not equipos:
        return filas, []
    ev, sv, fe = f0.get('evento') or '', f0.get('servidor') or '', f0.get('fecha') or ''
    # quién es un nombre EN ESE servidor (`por_servidor`): «223» es Six en FFA, también para ver si juega en otro lado
    _alias_sv = _otros_por_servidor().get(sv) or {}
    plan, informe = {}, []
    for k, (crudo, n) in equipos.items():
        nombre = re.sub(r'\s+', ' ', E.HISTORIA.sub('', crudo)).strip()
        ms = decidir(ev, sv, fe, nombre)
        por = 'lo decidió Dlx'
        if ms is None:
            # (con los OTROS equipos de la llave: el parecido que es exactamente uno de ellos es su inscripción)
            ms = integrantes_inscritos(nombre, sv, cuando, inscripciones, otros_equipos=set(equipos) - {k})
            por = 'su inscripción'
            if ms and len(ms) != n:
                ms, por = [], 'la inscripción nombra a %d y el formato es de %d' % (len(ms), n)
            elif ms and any(_en_otro_lado(m) for m in ms):
                ms, por = [], 'la inscripción dice %s, y la llave los pone también en otro lado' % ' + '.join(ms)
            elif not ms:
                por = 'ni la llave ni una inscripción dicen quiénes son'
            # ➖ y si no, el guion del nombre, cuando cada pieza es alguien (#492, #621): ver `integrantes_por_guion()`
            gs = [] if ms else integrantes_por_guion(nombre, sv)
            if gs and n and len(gs) != n:
                gs = []
            if gs and any(_en_otro_lado(x) or (_alias_sv.get(E.norm(x)) and _en_otro_lado(_alias_sv[E.norm(x)]))
                          for x in gs):
                por, gs = 'el guion dice %s, y la llave los pone también en otro lado' % ' + '.join(gs), []
            if gs:
                ms, por = gs, 'el guion: %s, cada uno es alguien' % ' + '.join(gs)
        plan[k] = (ms, nombre)
        informe.append((ev, sv, fe, nombre, ms, por))

    def _cobra(q):
        """💰 `cobra: <el lado entero>` -> `cobra: <sus integrantes>`. Las filas de ✅ Decidir (R26, «nadie siguió»)
        traen el lado como lo escribió la llave, y el motor lo cobraba como UNA persona: la #621 (FDS, 25/09) le pagaba
        la semifinal entera —3.500— a «last 🏳️‍⚧️ - Leyenda x5 🇦🇷:». Sin integrantes queda como está: `motor.nadie`"""
        x = q.group(2)
        ms = (plan.get(E.norm(E.HISTORIA.sub('', x))) or ([], ''))[0]
        return q.group(1) + (' + '.join(ms) + x[len(x.rstrip()):] if ms else x)
    for f in filas:
        for campo in ('ladoA', 'ladoB', 'ganador'):
            v = f.get(campo) or ''
            k = E.norm(E.HISTORIA.sub('', v))
            if k not in plan:
                continue
            ms, nombre = plan[k]
            if ms:
                f[campo] = ' + '.join(ms)
                _con_nota(f, 'Equipo: %s' % nombre)
            else:
                _con_nota(f, 'Sin integrantes: %s' % v)
        if 'cobra' in str(f.get('notas') or '').lower():
            f['notas'] = re.sub(r'(cobra\s*:\s*)([^;|]+)', _cobra, f['notas'], flags=re.I)
    return filas, informe


def equipos_de_lo_decidido(filas, textos, cuando, informe, **kw):
    """👥 `marcar_equipos()` otra vez, con las filas que sumó ✅ Decidir: las filas, y `informe` con lo nuevo.

    🔴 Las batallas que contesta Dlx —«ganó X», «nadie siguió», R24, R26— entran DESPUÉS de marcar los equipos de lo
    leído, con el lado como lo escribió la llave, y nadie las marcaba. En la 2v2 1 (#621, FDS, 25/09) el ciclo mismo
    había dicho que «last 🏳️‍⚧️ - Leyenda x5 🇦🇷:» era un equipo, y la semi sin final (R26) se lo pagó igual como a una
    persona: 3.500. En la #527 (FDS, 23/10) esperan dos batallas así, con «okam🇨🇷 -sosa🇺🇾» y «Scot 🇵🇪 - Sosa 🇺🇾 +
    mientras». Va ANTES de los nombres por servidor y por bandera, como con lo leído: después, el lado ya no se llama
    como en la llave. ⚠️ Lo que ya estaba marcado no cambia, y el mismo equipo no se anota dos veces en `informe`."""
    filas, inf = marcar_equipos(filas, textos, cuando=cuando, **kw)
    ya = {tuple(x[:4]) for x in informe}
    informe += [x for x in inf if tuple(x[:4]) not in ya]
    return filas


def lo_sumado_con_equipos(filas, desde, textos, cuando, informe, sv=None, vidas=False, cuenta=None, **kw):
    """👥🔀 Si `filas` creció desde la fila `desde` (lo que sumó ✅ Decidir, o la final marcada en la llave): sus equipos
    (`equipos_de_lo_decidido()`) y, con `sv`, los nombres por servidor, por evento y por bandera, en ese orden.

    🔴 EL ORDEN ES LO QUE ARREGLA (20/11/2026). La final marcada en la llave (`ganador_marcado()`) y la de ✅ Decidir
    (`decidir.final_decidida()`) entraban DESPUÉS del último `otro_en_servidor()`: el guion aceptaba «223🇦🇹» porque
    Dlx dijo que en FFA es Six, y la pieza le llegaba cruda al motor, que la pagaba como un fantasma (con una final de
    FFA hecha a mano: «223🇦🇹» 5.000 y Liberia 5.000, en vez de Six 5.000 y Liberia 5.000). Aplicarlos otra vez no
    cambia lo que ya cambiaron (12/11/2026). ⚠️ El 5 vidas no se marca (`vidas`): sus lados ya los arma su lector."""
    if len(filas) <= desde:
        return filas
    if not vidas:
        filas = equipos_de_lo_decidido(filas, textos, cuando, informe, **kw)
    if sv:
        filas = por_bandera(otro_en_evento(otro_en_servidor(filas, sv, cuenta=cuenta)))
    return filas


def parecido(a, b):
    return len(a & b) / float(len(a | b)) if (a or b) else 0.0


#: el encabezado que dice qué es el mensaje y no cómo se llama el evento (`titulo()`; igual en `llave_vivo.js`). 🔢 Y «Enfrentamiento»
#: en singular: es el título de la primera ronda de LKR (22/11/2026), no el nombre del evento, que sale del anuncio
TITULO_GENERICO = re.compile(r'(?:llaves?|brackets?|llaves? oficial(?:es)?|cruces|enfrentamientos?|emparejamientos'
                             # ⚽ y un grupo no es el nombre de nada («Grupo 1», el MUNDIALITO de LCW, 17/10/2026)
                             r'|(?:fase de )?grupos?(?:\s+[a-z0-9]{1,2})?'
                             # 🥊 ni el rótulo de un cruce: «BATALLA 1» (WOF, #814 y #820, 09 y 11/12/2026) es el primero
                             r'|(?:batalla|cruce|duelo|combate|match)\s*(?:n[°º]\s*)?#?\s*\d{1,2})',
                             re.I)


def _renglon_limpio(l):
    """Un renglón de la llave como lo lee `titulo()`: sin emojis, menciones ni adornos, con los espacios juntos."""
    limpio = re.sub(r'<a?:\w+:\d+>|<@[&!]?\d+>', ' ', l)
    # 🔴 EL `__` DEL SUBRAYADO DE DISCORD SE QUEDA, Y NO ES DESCUIDO: es
    # parte de la IDENTIDAD de 11 eventos ya cargados. `Eventos
    # Procesados` guarda «__ DESGRACIAS EN TOKYO VOL.10 __», y la clave es
    # (nombre, servidor, fecha): sacarlo acá los renombra, no los
    # encuentra y los carga OTRA VEZ con número nuevo. Pasó cerca el
    # 27/09/2026 —el chequeo miró `datos/llaves_t1.json`, que ya viene
    # limpio para la web, en vez del Sheet—. El nombre se limpia para
    # MOSTRARLO (`sheet/llaves_web.py`); para cambiarlo acá hay que migrar
    # antes las tres hojas del Operativo.
    # 🐍 la «I» de adorno pegada a una barra y los guiones sueltos: Snake Rap (07/10/2026) titula
    # `# 🔑 LLAVES 🔑` y abajo `> ]|I{•------» (Gallos del Under Amateur I «------•}I|[`
    limpio = re.sub(r'(?<=\|)[Il](?=[\[\]{}|])|(?<=[\[\]{}|])[Il](?=\|)', ' ', limpio)
    limpio = re.sub(r'[^\w\sÁÉÍÓÚÑáéíóúñ.\-]', ' ', limpio)
    limpio = re.sub(r'(^|\s)[-.]{2,}(?=\s|$)', '\\1 ', limpio)
    return re.sub(r'\s+', ' ', limpio).strip()


def _medio_cruce(ls, i):
    """🥊 ¿El renglón `i` es un lado de una batalla escrita hacia abajo («Onzas.s / VS / Marcosq14», WOF, #814)? El de abajo
    empieza con el «vs», o el de arriba termina en uno. Pura."""
    sig = next((x for x in ls[i + 1:] if x.strip()), '')
    ant = next((x for x in reversed(ls[:i]) if x.strip()), '')
    return bool(E.VS_ADELANTE.match(sig)) or (bool(E.SEP.search(ant)) and not E.SEP.split(ant)[-1].strip())


def titulo(texto):
    """Como se llama el evento. Solo para NOMBRARLO, nunca como clave."""
    # ⚽ con fase de grupos, el título está ANTES del primer grupo: lo de adentro son nombres («* TROT 🇪🇸»), no títulos
    if E.grupos_de(texto):
        ls = (texto or '').splitlines()
        corte = next((i for i, l in enumerate(ls)
                      if E.GRUPO_CAB.match(re.sub(r'<a?:\w+:\d+>', ' ', E.plano(l)).strip())), len(ls))
        texto = '\n'.join(ls[:corte])
    ls = (texto or '').splitlines()
    for i, l in enumerate(ls[:6]):
        limpio = _renglon_limpio(l)
        # 🥊 un renglón que es una batalla, o la mitad de una, nunca es el nombre del evento
        if len(limpio) < 3 or _medio_cruce(ls, i):
            continue
        # y «LLAVES» no es el nombre de nada: el nombre viene abajo, o del anuncio
        if TITULO_GENERICO.fullmatch(limpio):
            continue
        # 🔴 UNA LÍNEA DE GUIONES NO ES UN TÍTULO. Urban Freestyle abre sus
        # llaves con `** ----------------------------- **` y el nombre
        # abajo (`# COMPE SOLO 4X4`); como el guion se deja pasar, el
        # evento se llamaba «-----------------------------». Medido el
        # 27/09/2026 sobre sus 46 llaves: casi todas. Y el nombre es parte
        # de la identidad del evento —(nombre, servidor, fecha)—, así que
        # tres llaves del mismo día eran UN evento. Sin una letra, se sigue.
        if not re.search(r'[^\W\d_]', limpio):
            continue
        if E.RONDA.search(limpio) or E.nombres_de_linea(l):
            continue
        return limpio[:60]
    return None


def codigo_servidor(guild_id):
    """(codigo, por_que) de ese guild. Sale de datos/servidores.json.

    🔴 «SIN CODIGO» NO ES LO MISMO QUE «NO DECIDIDO», Y CONFUNDIRLOS ERA
    UN BUG. La primera version preguntaba solo por `servidores` y mandaba
    las 7 llaves de LIVONIA a la pila de problemas, como si faltara
    configurarlo. No falta: **LIVONIA y CONFED estan declarados en
    `solo_identidad` desde el 19/09** — *«para: sacar Discord ID, nada
    mas»*. El bot esta ahi para leer identidades, no para contar sus
    eventos.

    ⚠️ Y la confusion tenia un costo real hacia el otro lado: alguien que
    leyera «servidor sin codigo, 7 llaves» podia agregarlo a
    `servidores` para «arreglarlo» — y ahi los eventos de LIVONIA
    empezarian a sumar para la Liga, que es lo contrario de lo decidido.

    Los tres casos quedan separados:

        ('FFA', 'liga')       cuenta: sus eventos entran
        (None, 'identidad')   decidido que NO: se saltea callado
        (None, 'desconocido') ESE si es un hueco de configuracion
    """
    p = os.path.join(BASE, 'datos', 'servidores.json')
    with io.open(p, encoding='utf-8') as f:
        d = json.load(f)
    for k, v in (d.get('servidores') or {}).items():
        if isinstance(v, dict) and str(v.get('guild_id')) == str(guild_id):
            return k, 'liga'
    for k, v in (d.get('solo_identidad') or {}).items():
        if isinstance(v, dict) and str(v.get('guild_id')) == str(guild_id):
            return None, 'identidad'
    return None, 'desconocido'


# ── 🧩 LOS CASILLEROS SIN LLENAR (15/12/2026) ────────────────────────────────────────────────────────────────────────
# Lil Drako, en el Salón de la fama de DRA: «bugsito». El #795 de WOF (CUADRO DEL TORNEO, 14/12) publicó el cuadro antes
# de jugarse y nunca lo actualizó: la final decía «Ganador semifinal 1 vs Ganador semifinal 2» y una semi «DarnBless vs
# Ganador batalla 4». El lector los tomó como PERSONAS: «Ganador semifinal 1» salió campeón en el Salón de la fama, con
# 1.875 puntos, y los que sí jugaron (Meta, DarnBless, MCO) se quedaron sin lo suyo. Y una etiqueta pegada al nombre,
# «- Semifinal 1. Meta», hizo que Meta se llamara «Semifinal 1. Meta» en toda la llave.
# La regla: UN CASILLERO NUNCA ES UNA PERSONA. Si apunta a una batalla que ya tiene ganador, es ese ganador (o el que
# perdió, si dice «perdedor»); si no, la llave está incompleta y se espera (va a Pendientes), en vez de inventar gente.

#: la etiqueta de cruce pegada adelante del primer nombre: «Semifinal 1. Meta», «Cuartos 2) Ana», «Final - X».
#: ⚠️ Sólo con número y «.» o «)» (o la palabra Final y un guion): «Semifinal 2: DarnBless» ya lo resolvía el lector
_ETIQ_CRUCE = re.compile(r'^(?P<pre>[ \t]*(?:[-•*·▪▸►]|\d{1,2}[.)])?[ \t]*)'
                         r'(?:semi[ \t]*final(?:es)?|semis?|cuartos?(?:[ \t]+de[ \t]+final)?|octavos?(?:[ \t]+de[ \t]+final)?|batalla|cruce)'
                         r'[ \t]*#?[ \t]*\d{1,2}[ \t]*[.)][ \t]+(?=\S)', re.I | re.M)
#: qué es un casillero y a cuál batalla apunta: `nombres.es_casillero()` y `nombres.a_que_apunta()`, en un solo lugar
es_casillero = NB.es_casillero
#: 🕳️ el lado que nadie sabe quién fue: no cobra, no es duelo y no es un nombre desconocido (`Sin integrantes`, como `OTRO_FINALISTA`)
NO_SE_SABE = 'no se sabe'
#: «A vs B ➔ Ganador: B» (el #789 de DDF, 06/12/2026: «KUNI ➔ Ganador: KUNI» y «DOMINICK➔ Ganador: CHOP» entraron como
#: dos personas; y «➔ WALKER (EN REPLICA VS DOMINICK)»): desde la flecha hasta el final del renglón es una anotación, no un
#: nombre. Se saca, y el ganador sale de la ronda siguiente, como en cualquier llave. ⚠️ Sólo en renglones con «vs»
_FLECHA = re.compile(r'[ \t]*(?:➔|➜|➡️?|→|=>|⇒)')
_VS_LINEA = re.compile(r'\bvs\.?(?=\s|$)|🆚', re.I)


def _plano(s):
    """El lado sin banderas, emojis, tildes ni puntuación, en minúsculas y con espacios simples. Pura."""
    import unicodedata
    t = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9#? ]', ' ', t)).strip()


def sin_etiquetas_de_cruce(texto):
    """El texto sin la etiqueta de cruce pegada al primer nombre («- Semifinal 1. Meta vs Last» → «- Meta vs Last») ni la
    anotación del ganador pegada al último («B ➔ Ganador: B»), sólo en los renglones que tienen un «vs». Pura."""
    out = []
    for l in str(texto or '').split('\n'):
        if re.search(r'\bvs\.?\b|🆚', l, re.I):
            l = _ETIQ_CRUCE.sub(lambda m: m.group('pre'), l, count=1)
            # la flecha es anotación sólo DESPUÉS del primer «vs»: «Fin ➡ vs dark» (DEBUT) es alguien llamado «Fin ➡»
            v = _VS_LINEA.search(l)
            f = _FLECHA.search(l, v.end()) if v else None
            if f and l[v.end():f.start()].strip():
                l = l[:f.start()].rstrip()
        out.append(l)
    return '\n'.join(out)


def _apunta_a(lado, ronda_actual, rondas, bats_por_ronda):
    """La batalla a la que apunta un casillero (`(ronda, índice, es el perdedor)`) o None. Pura."""
    ap = NB.a_que_apunta(lado)
    if not ap:
        return None
    cual, n, perdedor = ap
    i = rondas.index(ronda_actual) if ronda_actual in rondas else len(rondas)
    antes = [x for x in rondas[:i] if 'tercer' not in _plano(x)]
    if cual:
        cand = [x for x in antes if cual in _plano(x)]
        ronda = cand[-1] if cand else None
    else:
        ronda = antes[-1] if antes else None
    if ronda is None or n < 1 or n > len(bats_por_ronda.get(ronda, [])):
        return None
    return ronda, n - 1, perdedor


def _lugares(texto, lado):
    """Dónde está escrito `lado` en la llave, entero: «Ganador 1» no es el comienzo de «Ganador 10». Pura."""
    return [m.span() for m in re.finditer(r'(?<![^\W_])' + re.escape(lado) + r'(?![^\W_])', texto)]


def huecos_de(res):
    """Los lados de una llave resuelta que no son nadie: los casilleros y los cupos de plantilla («MC1» y «MC2»). Pura."""
    por = {}
    for b in res:
        por.setdefault(b[0], []).extend(b[1])
    cupos = {r: NB.codigos_de_ronda(ls) for r, ls in por.items()}
    return {l for b in res for l in b[1] if es_casillero(l) or NB.llano(l) in cupos[b[0]]}


def _sin_final_de_plantilla(texto, resolver):
    """El texto sin el renglón «Ganador SF1 VS Ganador SF2» si la final de verdad ya está escrita: hay UNA final. PUERTAS
    TORCIDAS (WOF, #841, 25/12/2026) dejó los dos, y el de la plantilla, llenado, era otra final con la dupla de antes del
    cambio de titular. Si es la única final, se llena como siempre. Pura."""
    fin = [b[1] for b in resolver(texto) if b[0] == 'FINAL']
    sobra = [l for l in fin if len(l) == 2 and all(es_casillero(x) for x in l)]
    if not sobra or len(sobra) == len(fin):
        return texto
    return '\n'.join(l for l in texto.split('\n')
                     if not any(a in l and b in l[l.index(a) + len(a):] for a, b in sobra))


def sin_casilleros(texto, resolver, decidida=None):
    """`(texto, pendientes)`: el texto con cada casillero reemplazado por el nombre al que apunta, en las vueltas que haga
    falta (resolver la semi deja resolver la final), y los casilleros que quedaron sin resolver. `resolver(texto)` es
    `escuchar.resolver` con lo de esa llave; `decidida(ronda, lados)` —opcional—, el ganador que contestó el organizador o
    Dlx de una batalla que la llave no dice: en el #795 (WOF, 14/12/2026) «Ganador semifinal 1» es Meta porque el staff
    contestó esa semi.

    ⚠️ CADA CASILLERO EN SU RONDA (19/12/2026): «Ganador 1» en semis es el de la 1.ª de cuartos y en la final el de la 1.ª
    semi. Se cambia el lugar que le toca a cada uno, no el texto en toda la llave."""
    t = _sin_final_de_plantilla(sin_etiquetas_de_cruce(texto), resolver)
    for _ in range(5):
        res = resolver(t)
        huecos = huecos_de(res)
        if not huecos and not any(NB.ganador_con_nombre(l) for b in res for l in b[1]):
            return t, []
        rondas, por = [], {}
        for b in res:
            if b[0] not in por:
                rondas.append(b[0])
                por[b[0]] = []
            por[b[0]].append(b)
        donde = {}
        for b in res:
            for lado in b[1]:
                nuevo = NB.ganador_con_nombre(lado) or None
                if lado in huecos:
                    a = _apunta_a(lado, b[0], rondas, por)
                    ob = por[a[0]][a[1]] if a else None
                    # ⚠️ «Ganador 3» en semis y «Ganador 1» en la final se parecen: un casillero no pasa de ronda
                    gan = ob[2] if ob and ob[2] not in huecos else None
                    gan = gan or (decidida(ob[0], ob[1]) if ob and decidida else None)
                    if gan and gan not in huecos:
                        if a[2]:
                            otros = [x for x in ob[1] if x != gan]
                            gan = otros[0] if len(otros) == 1 and otros[0] not in huecos else None
                        nuevo = gan
                if lado in huecos or nuevo:
                    donde.setdefault(lado, []).append(nuevo)
        cambios = []
        for lado, nuevos in donde.items():
            lug = _lugares(t, lado)
            if len(lug) == len(nuevos):
                cambios += [(s, x) for s, x in zip(lug, nuevos) if x]
            elif nuevos[0] and len(set(nuevos)) == 1:
                cambios += [(s, nuevos[0]) for s in lug]
        if not cambios:
            break
        for (i, j), x in sorted(cambios, reverse=True):
            t = t[:i] + x + t[j:]
    res = resolver(t)
    huecos = huecos_de(res)
    pend = []
    for b in res:
        pend += [l for l in b[1] if l in huecos and l not in pend]
    return t, pend


def sin_huecos(filas, dudas, huecos):
    """Las filas y las dudas de una llave con casilleros que quedaron sin resolver: NINGUNO ES UNA PERSONA (19/12/2026).

    · el que ganó contra un casillero ganó: su rival queda `NO_SE_SABE`, que no cobra ni es duelo;
    · la fila que «gana» un casillero se va: no se sabe quién fue;
    · y la pregunta se va entera: a nadie se le pregunta si ganó «Ganador» o «Ganador» (COMPE DE FREESTYLE, WOF, 19/12/2026).

    La llave sigue su camino de siempre: sin campeón no suma, y con campeón suma lo que se sabe. Pura."""
    if not huecos:
        return filas, dudas
    ks = {E.norm(x) for x in huecos}
    es = lambda x: E.norm(x or '') in ks                                             # noqa: E731
    out = []
    for f in filas:
        if es(f.get('ganador')) or (es(f.get('ladoA')) and es(f.get('ladoB'))):
            continue
        for c in ('ladoA', 'ladoB'):
            if es(f.get(c)):
                n0 = str(f.get('notas') or '').strip()
                f = dict(f, **{c: NO_SE_SABE, 'notas': (n0 + '; ' if n0 else '') + 'Sin integrantes: %s' % NO_SE_SABE})
        out.append(f)
    return out, [d for d in dudas if not (len(d) >= 5 and any(es(x) for x in d[4]))]


def _decidida(ev, sv, fecha, ronda, lados):
    """El lado que ✅ Decidir dio por ganador de una batalla, o `None`. Para `sin_casilleros()`."""
    import decidir as DEC
    g = DEC.decision_batalla(DEC.detalle_batalla(ev, sv, fecha, ronda, lados))
    return None if not g or g == DEC.NADIE else next((x for x in lados if E.norm(x) == E.norm(g)), None)


def filas_de(hallazgo, nombre=None, fecha=None, gente_grupo=None, formato='', hist=None, conocidos=None, cuenta=None):
    """(filas para `Entrada`, dudas, sabidas) de UNA llave. `formato`: lo que dice su anuncio (`formato_de()`).
    `hist` y `conocidos` —opcionales, para el self-check— reemplazan a `datos/inscritos_hist.json` y a las
    inscripciones de `anuncios.json` (`inscriptos_de()`), así la prueba no depende de qué se cayó de la ventana.

    🔴 `nombre` LO PONE EL GRUPO, Y ESO CIERRA UNA GRIETA DE COMPOSICION.
    `titulo()` dice en su propio docstring *«solo para NOMBRARLO, nunca
    como clave»*, y `procesar_entrada.numeros_por_evento()` **keyea por
    `(nombre, servidor, fecha)`**. Cada mitad es defendible y juntas
    hacen que lo que un modulo declara inservible como clave sea
    exactamente lo que el otro usa de clave.

    Sin esto, un evento repartido en dos mensajes —el caso que Dlx
    describio: *«a veces eliminan las llaves x error pero lo vuelven a
    poner, y eso seria otro mensaje ID»*— entra a `Entrada` con **dos
    nombres**, saca **dos numeros de evento** y se cuenta dos veces. Y
    ese es el unico error de la cadena que su propio docstring dice que
    **no se arregla volviendo a correr**.

    ⚠️ `agrupar()` ya resolvia que son el mismo evento y **su resultado
    no lo usaba nadie para nombrar**. La decision existia y el codigo
    leia de otro lado, que es la forma que este repo documenta tres
    veces en `CLAUDE.md`.

    🔴 `Pendientes` ES PARA LO CONFUSO, NO PARA TODO LO QUE NO ENTRA.
    Dlx, 21/09: *«que casi nunca se vayan cosas a pendientes a menos que
    el sistema detecte algo muy confuso»*. La primera version mandaba
    **67 de 180** —el 37 %— y eso no es una cola, es un vertedero: nadie
    revisa una lista donde un tercio son avisos repetidos de cosas ya
    decididas.

    Ahora se separan dos montones:

        `dudas`    lo que una persona PUEDE arreglar mirando la llave
        `sabidas`  limitaciones conocidas — se CUENTAN, no se encolan

    En `sabidas` van las batallas de tres o mas (el formato tiene dos
    lados y Dlx dejo esa decision para despues), el tercer puesto (no
    tiene ronda siguiente: es la forma del torneo) y el servidor sin
    codigo (es UN servidor, no una duda por batalla).
    """
    txt, _pend = hallazgo['texto'], []
    sv, por_que = codigo_servidor(hallazgo['guild'])
    ev = nombre or titulo(txt) or '(sin titulo)'
    fecha = fecha or hallazgo.get('fecha') or ''
    ids = ids_de(hallazgo)
    gente = plantel(txt, ids)
    # 🔴 LA ESCALA SALE DEL FORMATO, NO DE CUÁNTOS NOMBRES DISTINTOS HAY. Dlx,
    # 28/09/2026, por la COMPE DEL VACILE (Majiztral dos veces en octavos, 15
    # nombres en una llave de 16): *«en sí el formato es de 16»*. El que
    # revive ocupa dos lugares de la primera ronda, así que se cuenta dos
    # veces para elegir la escala (`motor.escala_de()`). Ver
    # `repetidos_en_la_primera()`. Y el equipo que la llave nombra con un
    # solo nombre («TEAM VENECIA» en un 2VS2) es de dos: `faltan_en_equipos()`.
    n_part = len(gente_grupo or gente) + repetidos_en_la_primera(txt) + faltan_en_equipos(txt)
    filas, dudas, sabidas = [], [], collections.Counter()

    if por_que == 'identidad':
        # decidido que no cuenta: se saltea y se dice, no se encola
        sabidas['solo identidad, sus eventos no cuentan: %s'
                % hallazgo['servidor'][:20]] += 1
        return filas, dudas, sabidas
    if not sv:
        # ⚠️ ESTE SI ES UN HUECO: un servidor donde el bot esta y que no
        # esta declarado en ninguno de los dos lados. Hay que decidirlo.
        dudas.append((ev, '(servidor)', hallazgo['servidor'][:30],
                      'no está en `servidores` ni en `solo_identidad`'))
        return filas, dudas, sabidas
    # 🔑 un evento de vidas de #veredictos: sus batallas ya vienen armadas
    if hallazgo.get('vidas'):
        return filas_vidas(hallazgo, ev, sv, fecha)

    # 🔑 `conocidos=` ERA EL PARAMETRO QUE FALTABA. Ver `inscriptos_de()`:
    # sin él, los nombres de la llave se resuelven contra el texto crudo y
    # salen partidos por los paréntesis y los `+` de los equipos.
    # 🔑 Y LOS NOMBRES QUE DISCORD TRAE CON CADA MENCIÓN, después de los del
    # padrón: resuelven a quien todavía no tiene su ID cargado. Ver
    # `escuchar.menciones_de()`.
    # 🔑 EL QUE SIGUE SIENDO MENCIÓN EN UNA FILA —el que perdió y no aparece
    # después— entra con su nombre: el del padrón si está, si no el de
    # Discord (`nombre_visible()`), lo mismo que ya hacen las batallas que
    # decide Dlx en ✅ Decidir. Un `<@id>` en `Entrada` no es nadie para el
    # motor. El que pasó ya viene con el nombre de la ronda siguiente (ver
    # `escuchar.resolver()`).
    def _v(lado):
        return nombre_visible(lado, ids) if lado and E.MENCION.search(lado) else lado

    # 🔑 Y QUIÉN ES CADA NOMBRE, por su cuenta: el que cambia de nombre de una ronda a otra sigue
    # siendo él (02/10/2026, Oasis como «Park-Ji Sung🇰🇷»). Ver `personas()`.
    _q0 = _q = personas(sv, hallazgo.get('menciones'))
    # 🔤 Y LA GRAFÍA CORTA DE QUIEN SE ANOTÓ PARA ESTE EVENTO, cuando desaparece justo donde entra él (OJITOS y SOUL B,
    # #648): ver `quien_con_grafias()`. La llave de #veredictos ya viene resuelta y no pasa por acá. ⚠️ Sin los nombres
    # que Dlx decidió para ESTE evento (revisión del 20/11/2026): ésos los cambia `otro_en_evento()` después
    _dec = {}
    if hallazgo.get('res') is None:
        try:
            import decidir as DEC
            _dec = DEC.quien_en_evento(ev, sv, fecha) or {}
        except Exception:                                # noqa: BLE001
            _dec = {}
        _q = quien_con_grafias(_q0, sv, [hallazgo], hist=hist, decididos=_dec)
    # 👥 EL MISMO NOMBRE CON OTRA BANDERA EN DOS BATALLAS DE LA MISMA RONDA: ver `homonimos_de_ronda()`. Los que son dos
    # —o no se sabe— van a `resolver()` como están escritos; los 'dos', después, con su nombre de la Lista. ⚠️ Con el
    # formato del anuncio (revisión del 20/11/2026), como `marcar_revividos()`: si no, en un evento que dice
    # «Pandillas» sólo en el anuncio, uno los separaba y el otro no. Y también la llave de #veredictos: viene resuelta,
    # pero `hallazgo_de_veredicto()` deja a esos dos con su bandera, y acá reciben su nombre de la Lista y su pregunta
    homs = homonimos_de_ronda(txt, sv, formato=formato)
    # 🪪 LOS QUE SON DE OTRA PERSONA PORQUE LO DICE LA CUENTA QUE SE ANOTÓ A ESTE EVENTO (`de_la_cuenta()`; `main()` la saca de
    # todo el grupo). Se cambian después, con los nombres por servidor (`otro_en_servidor()`): acá sólo se cuida que no pierdan
    # la bandera al canonizarse —la #874 tiene la inscripción «agustin 🇨🇱» que escribió otro— y que dos con el mismo nombre no
    # se crucen de ronda
    if cuenta is None:
        cuenta = {} if hallazgo.get('res') is not None else de_la_cuenta([hallazgo], sv, hist=hist, decididos=_dec, quien=_q0)
    hallazgo['_cuenta'] = cuenta
    _sep_cu = getattr(cuenta, 'separar', frozenset())
    _no_canon = {k for k, _b in cuenta}
    # 🔑 la llave como se jugó, de #veredictos, ya viene resuelta: ver `hallazgo_de_veredicto()`
    # 🧩 los casilleros sin llenar («Ganador semifinal 1»): se resuelven o la llave espera. Ver `sin_casilleros()`
    if hallazgo.get('res') is None:
        _res = lambda t: E.resolver(t, conocidos=inscriptos_de(sv) if conocidos is None else conocidos, ids=ids, quien=_q,
                                    separar={k for k, d in homs.items() if d['es'] != 'uno'} | _sep_cu, sin_canon=_no_canon)
        txt, _pend = sin_casilleros(txt, _res, lambda r, ls: _decidida(ev, sv, fecha, r, ls))
        # 🕳️ y la que deja «Por definir» en su PRIMERA ronda nunca se llenó (WOF, 17/12/2026: cuatro octavos de ocho): no se
        # sabe cuánta gente compitió, que es lo que elige la escala. Espera entera, como siempre
        _r1 = E.rondas_de(txt)[:1]
        if any(NB.CASILLERO_VACIO.match(NB.llano(x)) for _r, bs in _r1 for b in bs for x in b):
            dudas.append((ev, '(llave incompleta)', ', '.join(_pend[:4]),
                          'la llave tiene casilleros sin llenar en su primera ronda: hasta que el organizador la complete, no suma'))
            return filas, dudas, sabidas
        if _pend:
            sabidas['casilleros sin llenar (no son nadie)'] += len(_pend)
    res = _con_su_nombre(hallazgo['res'], homs) if hallazgo.get('res') is not None else _con_su_nombre(
        E.resolver(txt, conocidos=inscriptos_de(sv) if conocidos is None else conocidos, ids=ids, quien=_q,
                   separar={k for k, d in homs.items() if d['es'] != 'uno'} | _sep_cu, sin_canon=_no_canon), homs)
    # y los que no se sabe, para preguntarlos: ver `main()`. Salvo los que ya dijo la cuenta que se anotó (`de_la_cuenta()`)
    hallazgo['_homonimos'] = [d for k, d in homs.items() if d['es'] is None and k not in _sep_cu]
    # 🔑 lo que la llave enseñó de quién es quién: ver `identidad_de_grupo()`
    hallazgo['_cambios'] = list(getattr(res, 'cambios', ()) or ())
    for bat in res:
        ronda, lados, ganador, razon = bat
        # 🔴 EN UNA BATALLA DONDE PASAN VARIOS, LOS QUE NO PASAN CAYERON
        # AHI —y eso es un puesto—. Hasta el 24/09/2026 esto se contaba
        # como «limitacion conocida» y no se escribia ninguna fila: medido
        # ese dia, **30 batallas** en las llaves de FFA, casi todas de 4
        # con 2 que pasan. Los eliminados quedaban sin sus puntos.
        #
        # ⚠️ LA REGLA YA ESTABA DECIDIDA, para los triples, justo abajo:
        # *«el puesto si se reparte y el duelo no»*. Esto es el mismo caso
        # un paso mas alla —una batalla de muchos—, asi que va con la misma
        # nota: `triple`, que `resultados._filas_uno()` deja afuera del 1v1.
        #
        # ⚠️ El `ladoA` es uno de los que paso y NO es «quien le gano»:
        # el motor solo usa la fila para saber quien cayo y en que ronda
        # (`motor._perdedor`), y el que paso cobra por su ronda siguiente.
        # La nota lo dice para quien mire la hoja.
        pasan = [x for x in (getattr(bat, 'pasan', None) or []) if x in lados]
        # 🔑 UN GRUPO DEL FILTRO DONDE NO PASÓ NADIE: caen todos. Ver el
        # final de `escuchar.resolver()`. El lado que pasa va VACÍO, y así
        # lo lee el motor: `_perdedor()` devuelve el lado que no es el
        # ganador, y el ganador vacío es el lado vacío. Con la nota
        # `triple`, `resultados._filas_uno()` la deja afuera de los duelos.
        if ganador is None and razon.startswith('pasan 0'):
            for p in lados:
                filas.append({'evento': ev, 'servidor': sv, 'fecha': fecha,
                              'participantes': n_part,
                              'ronda': ronda.lower(),
                              'ladoA': '', 'ladoB': _v(p), 'ganador': '',
                              'notas': 'triple (%d bandas, pasan 0)' % len(lados)})
            sabidas['filtro de %d donde no pasa nadie -> %d fila(s), sin duelo'
                    % (len(lados), len(lados))] += 1
            continue
        if ganador is None and 'pasan' in razon and pasan:
            caen = [l for l in lados if l not in pasan]
            # 🏆 Y LOS DEMÁS QUE PASAN, EN LA NOTA (Dlx, 14/10/2026, con la PRITTY FREE: «la llave no fue detectada
            # correctamente que digamos»). Cada fila es «el primero que pasó contra uno que cayó», así que al segundo
            # que pasa no lo anotaba nadie: verc, agus, Nemi, cronox y za no salían en los octavos de su grupo. La llave
            # de la página lo dibuja (`llaves_web.armar()`). ⚠️ Y DESDE EL 20/11/2026 CAMBIA PAGOS: el motor la lee en
            # el bucle de la regla 4.51 («Ganó en equipo y no siguió»), así que el EQUIPO de esta nota que no sigue
            # cobra su parte de la ronda, como el ganador de la fila (PichulaMc en #563, GHV en #593). El que pasa solo
            # y no sigue, no: ése es el 1 contra 1 de Geoka
            nota = 'triple (%d bandas, pasan %d)' % (len(lados), len(pasan))
            if len(pasan) > 1:
                nota += '; ' + TAMBIEN_PASA + ' ' + ' / '.join(_v(x) for x in pasan[1:])
            for p in caen:
                filas.append({'evento': ev, 'servidor': sv, 'fecha': fecha,
                              'participantes': n_part,
                              'ronda': ronda.lower(),
                              'ladoA': _v(pasan[0]), 'ladoB': _v(p),
                              'ganador': _v(pasan[0]),
                              'notas': nota})
            sabidas['batalla de %d donde pasan %d -> %d fila(s), sin duelo'
                    % (len(lados), len(pasan), len(caen))] += 1
            continue
        # 🔑 SI LA LLAVE NO DICE QUIÉN GANÓ, LO PUEDE DECIR #VEREDICTOS (02/10/2026). Dlx: *«detectar los veredictos en
        # el canal de veredictos»*. POESÍA CRUDA (URBF, 01/10) no escribió el campeón y su final se iba a ✅ Decidir
        # —sin campeón, el evento entero no suma—; en #veredictos decía `PICHULAMC vs Riferian` y `PICHULAMC X MÍNIMA`.
        # Los dos lados tienen que ser los del veredicto, en ese servidor y a pocas horas: ver
        # `escuchar.ganador_por_veredicto()`. La fila lo dice en la nota.
        #
        # 🧑‍⚖️ PERO LO QUE UNA PERSONA YA CONTESTÓ MANDA SOBRE EL VEREDICTO (21/11/2026). Una batalla se pregunta en ✅
        # Decidir (o con el botón al organizador) porque el lector no tenía con qué decidirla: el veredicto se había borrado
        # a los 7 días o no coincidía. Cuando los veredictos pasaron a guardarse toda la temporada volvieron 839, y la
        # final de esta misma POESÍA CRUDA (#380) cambió de campeón: el organizador había contestado Riferian (Erian) el
        # 12/10, y el veredicto del 01/10 dice PichulaMc. Una respuesta de una persona no se da vuelta sola: si está mal,
        # se cambia en ✅ Decidir. La batalla sigue sin ganador acá y la decide `decision_batalla()` más abajo
        por_veredicto = False
        if (ganador is None and len(lados) == 2 and 'pasan' not in razon and 'tercer puesto' not in razon
                and ya_contestada(ev, sv, fecha, ronda, [nombre_visible(l, ids) for l in lados]) is None):
            g_v = E.ganador_por_veredicto(lados, hallazgo.get('guild'), hallazgo.get('cuando'), quien=_q)
            if g_v:
                ganador, por_veredicto = g_v, True
        if ganador is None:
            # un cruce de un solo lado que espera rival (`⌞X⌝ 🆚 ⌞⌝`, ver
            # `escuchar.nombres_de_linea()`): no hay a quién preguntar quién ganó
            if 'tercer puesto' in razon or 'pasan' in razon or len(lados) < 2:
                sabidas[razon if len(lados) >= 2 else 'cruce de un solo lado, esperando rival'] += 1
            else:
                # el quinto: los lados con su nombre, para preguntar quién ganó
                dudas.append((ev, ronda, ' vs '.join(lados), razon,
                              [nombre_visible(l, ids) for l in lados]))
            continue
        # 🔴 UNA BATALLA A TRES BANDAS SE PARTE EN UNA FILA POR PERDEDOR,
        # Y ANTES SE TIRABA ENTERA.
        #
        # `Entrada` tiene dos lados —`Lado A` y `Lado B`— así que un
        # `A vs B vs C` no entra, y el lector lo contaba como limitación
        # conocida. Medido el 23/09/2026 sobre el #349: **6 personas se
        # quedaban sin su puesto de cuartos**, o sea sin sus puntos,
        # porque su batalla no existía.
        #
        # ⚠️ Y LA CONVENCIÓN PARA ESTO YA ESTABA EN EL CÓDIGO:
        # `resultados._filas_uno()` descarta del `1v1` las filas cuya
        # nota dice **«triple»**. O sea que alguien ya había decidido
        # que un 1v2 no es un duelo — y el lector nunca producía esa
        # nota. Es la misma forma que los equipos: la regla escrita y el
        # dato entrando por otro lado.
        #
        # ⚠️ EL PUESTO SÍ SE REPARTE Y EL DUELO NO. Los dos perdedores
        # caen en la misma ronda, que es lo que les da sus puntos; pero
        # ninguna de las dos filas entra a `1v1`, porque una batalla a
        # tres no son dos duelos.
        if len(lados) > 2:
            perdedores = [l for l in lados if l != ganador]
            for p in perdedores:
                filas.append({'evento': ev, 'servidor': sv, 'fecha': fecha,
                              'participantes': n_part,
                              'ronda': ronda.lower(),
                              'ladoA': _v(ganador), 'ladoB': _v(p),
                              'ganador': _v(ganador),
                              'notas': 'triple (%d bandas)' % len(lados)})
            sabidas['batalla de %d bandas -> %d fila(s), sin duelo'
                    % (len(lados), len(perdedores))] += 1
            continue
        if len(lados) != 2:
            sabidas['batalla de %d, el formato tiene 2 lados' % len(lados)] += 1
            continue
        # 🎟️ EL CUPO CEDIDO: GANÓ UNO Y SIGUIÓ EL OTRO (Dlx, 25/12/2026: «hay personas que ganan y dejan su cupo»). La
        # victoria es del que ganó, y el que perdió y siguió cobra como revivido (`marcar_revividos()` lo ve volver en la
        # ronda de después y `motor` ya sabe pagarlo). SNAKE INSIGNIA (#496, 21/10): los tres jueces dieron la semi a Over y
        # a la final fue Agus. Es el único de las 335 batallas de la T1 que tienen veredicto y llave.
        # ⚠️ Sólo con dos jueces o más de acuerdo (`escuchar._es_fuerte()`): un 1–0 puede ser un voto suelto, y las cuatro
        # batallas de un voto que no coincidían estaban bien en la llave. Nunca en la final —después no hay nadie que siga—,
        # ni en una doble eliminación —el que pierde vuelve por el reglamento— ni sobre lo que ya contestó una persona
        cedido = ''
        if (not por_veredicto and not E.es_doble(E.rondas_de(txt)) and not razon.startswith('podio')
                and ronda.upper() not in ('FINAL', 'TERCER LUGAR', 'TERCER PUESTO')
                and ya_contestada(ev, sv, fecha, ronda, [nombre_visible(l, ids) for l in lados]) is None):
            g_f = E.ganador_por_veredicto(lados, hallazgo.get('guild'), hallazgo.get('cuando'), quien=_q, fuerte=True)
            if g_f and g_f != ganador:
                cedido = 'cupo cedido: siguió %s; cobra: %s' % (_v(ganador), _v(g_f))
                ganador = g_f
                sabidas['cupo cedido: ganó uno y siguió el otro, según #veredictos'] += 1
        otro = lados[0] if lados[1] == ganador else lados[1]
        filas.append({'evento': ev, 'servidor': sv, 'fecha': fecha,
                      # 🔴 EL PLANTEL DEL GRUPO Y NO EL DEL MENSAJE, y
                      # este es el tercero del mismo molde —después del
                      # nombre y la fecha— pero el único que **cambia
                      # los puntos**: `motor.escala_de()` elige la tabla
                      # con este número (4-7, 8-15, 16+). Con dos
                      # mensajes, `motor.procesar()` se queda con el
                      # `max`, que no es la unión: 6 y 7 dan «4-7»
                      # cuando el evento tuvo 12 y le tocaba «8-15».
                      'participantes': n_part,
                      'ronda': ronda.lower(),
                      'ladoA': _v(ganador), 'ladoB': _v(otro),
                      'ganador': _v(ganador),
                      # ⚠️ EL TERCERO QUE SALE DEL PODIO NO ES UN DUELO: la
                      # llave no trae esa batalla y no se sabe si se peleó.
                      # Con la nota, `resultados._filas_uno()` la deja
                      # afuera de `1v1` y el motor igual paga 3ro y 4to.
                      'notas': ('podio: tercer puesto sin batalla en la llave'
                                if razon.startswith('podio') else
                                'ganador según #veredictos' if por_veredicto else cedido)})
    # 🔑 LA NAVE DE FUNA (Dlx, 29/09/2026): la fase de eliminación no tiene
    # batallas, así que ninguna fila de arriba la trae. Ver `filas_funa()`.
    fu = E.funa_de(txt)
    if fu:
        base = {'evento': ev, 'servidor': sv, 'fecha': fecha, 'participantes': n_part}
        filas, resuelta = filas_funa(filas, fu, txt, base)
        if resuelta:
            dudas = [d for d in dudas if str(d[1]).upper() != 'FINAL']
        sabidas['nave de funa: %d en la fase' % len(fu)] += 1
    # ⚽ LA FASE DE GRUPOS (el MUNDIALITO de LCW, 17/10/2026): quien cayó en su grupo, una fila como la de la funa —el lado
    # que pasa vacío, y el motor los paga juntos—. Ver `escuchar.grupos_de()`
    gr = None if fu else E.grupos_de(txt)
    if gr:
        k = lambda x: E.norm(E.HISTORIA.sub('', x or ''))  # noqa: E731
        arriba = {k(x) for f in filas for x in (f.get('ladoA'), f.get('ladoB'), f.get('ganador')) if x}
        por_g = collections.Counter(g for g, _n, _p in gr)
        vistos, caen = set(), 0
        base = {'evento': ev, 'servidor': sv, 'fecha': fecha, 'participantes': n_part}
        for g, n, pasa in gr:
            if not k(n) or k(n) in arriba or k(n) in vistos:
                continue
            vistos.add(k(n))
            caen += 1
            filas.append(dict(base, ronda='fase de eliminación', ladoA='', ladoB=n, ganador='',
                              notas='fase de grupos: cayó en el grupo %s (%d en el grupo)' % (g, por_g[g])))
        sabidas['fase de grupos: %d grupos, %d cayeron' % (len(por_g), caen)] += 1
    # 🔤 Y LOS NOMBRES QUE NADIE CONOCE, CON LAS FILAS YA RESUELTAS (auditoría del 19/11/2026, punto 20): cada integrante
    # de un equipo contra las inscripciones de una persona (`con_integrantes()`, «Park ji sunk🇰🇷 + Chuwin🇪🇸» de la #629)
    # y la grafía corta o con una letra cambiada de quien se anotó para este evento (`grafias_del_evento()`, «LANCER L»
    # de la #659). Después de decidir quién ganó, a propósito: ver `escuchar.canonizador()` (`integrantes`). Las dudas se
    # quedan como se leyeron: con su texto se guarda lo que se contesta en ✅ Decidir. ⚠️ Con el `quien` de siempre y no
    # con el de las grafías: con ése, el nombre que hay que cambiar ya «es alguien» y no se cambiaba, y lo hacía después
    # `main()` según hubiera o no una batalla decidida antes en la corrida (#479, #372: el resultado dependía del orden)
    if filas and hallazgo.get('res') is None:
        filas = con_integrantes(filas, sv, [hallazgo], conocidos=conocidos, hist=hist)
        filas, hallazgo['_grafias'] = grafias_del_evento(filas, sv, [hallazgo], gente_grupo or gente, quien=_q0,
                                                         hist=hist)
    filas, dudas = sin_huecos(filas, dudas, _pend)
    return filas, dudas, sabidas


_INTEG = {}


def con_integrantes(filas, sv, llaves, conocidos=None, hist=None):
    """👥 Las filas con cada integrante de un equipo que nadie conoce llevado a la inscripción de una persona que se anotó
    para ESTE evento (`llaves`, ver `inscritos_del_evento()`): la regla 3 de la canonización, integrante por integrante
    (`escuchar.canonizador()`, `integrantes`). Los lados, el ganador y los equipos de «cobra:» y «también pasa:».
    `conocidos` —opcional— son las inscripciones (`inscriptos_de()`), y `hist` las de `inscritos_hist.json`.

    ⚠️ QUIÉN SE ANOTÓ SALE DE `inscritos_hist.json`, PERO EL NOMBRE QUE SE PONE SALE DE `anuncios.json` (revisión del
    20/11/2026). `del_evento` sólo filtra el mapa de `escuchar.canonizador()`, que se arma con `inscriptos_de()`: las
    4.000 inscripciones más nuevas. La de la #629, «Park-Ji Sung🇰🇷» (ACAD, 13/11), está hoy en esa ventana —el 20/11
    iba del 17/10 al 20/11— y se cae a mediados de diciembre; desde ahí, releer la #629 o recalcularla vuelve a dar
    «Park ji sunk» y Oasis pierde los 2.625 de la semi. `inscritos_hist.json` no guarda la inscripción como se escribió
    (sólo el nombre normalizado y la bandera), así que armar el candidato con eso le pondría a la fila «parkjisung🇰🇷».
    Queda para un punto aparte, medido antes con `comparar_lector`."""
    if conocidos is None:
        if sv not in _INTEG:
            c = E.canonizador(inscriptos_de(sv))
            _INTEG[sv] = getattr(c, 'integrantes', None)
        f0 = _INTEG[sv]
    else:
        c = E.canonizador(conocidos)
        f0 = getattr(c, 'integrantes', None)
    del_evento = {n for ns in inscritos_del_evento(sv, llaves, hist).values() for n in ns}
    if f0 is None or not del_evento:
        return filas

    def f(x):
        return f0(x, del_evento)
    for fila in filas:
        for k in ('ladoA', 'ladoB', 'ganador'):
            if fila.get(k) and E._equipo(fila[k]):
                fila[k] = f(fila[k])
        notas = str(fila.get('notas') or '')
        if '+' in notas or '&' in notas:
            def _en_nota(q):
                xs = q.group(2).split(' / ')
                ys = [f(x) if E._equipo(x) else x for x in xs]
                return q.group(0) if ys == xs else q.group(1) + ' / '.join(ys)
            fila['notas'] = re.sub(r'((?:cobra|también pasa)\s*:\s*)([^;|]+)', _en_nota, notas, flags=re.I)
    return filas


def _con_grafias_de_grupo(filas, sv, g, quien=None, hist=None, conocidos=None):
    """Las filas de un grupo con `con_integrantes()` y `grafias_del_evento()` otra vez: las que suma ✅ Decidir salen de
    la pregunta con el nombre como se leyó. Lo leído ya pasó por `filas_de()`, y pasarlo otra vez no lo cambia. Lo que
    cambia se suma a lo de la primera llave del grupo, para el resumen. `hist` y `conocidos`, para el self-check."""
    if not filas or not sv:
        return filas
    llaves = g.get('llaves') or []
    filas, cambios = grafias_del_evento(con_integrantes(filas, sv, llaves, conocidos=conocidos, hist=hist), sv, llaves,
                                        g.get('plantel') or (), quien=quien, hist=hist)
    if cambios and g.get('llaves'):
        g['llaves'][0]['_grafias'] = list(g['llaves'][0].get('_grafias') or []) + cambios
    return filas


def _otros_por_servidor():
    """`{sv: {nombre normalizado: persona}}` de `datos/akas_a_mano.json` (`por_servidor`). `{}` si no hay."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
            ps = (json.load(f) or {}).get('por_servidor') or {}
    except (OSError, ValueError):
        return {}
    return {sv: {E.norm(a): r for a, r in (m or {}).items() if E.norm(a)} for sv, m in ps.items()}


#: 🏆 en la nota de un grupo donde pasan varios, los demás que pasan: «…; también pasa: A / B»
TAMBIEN_PASA = 'también pasa:'


def otro_en_servidor(filas, sv, mapa=None, cuenta=None):
    """Las filas de un evento de `sv` con los nombres que EN ESE SERVIDOR son otra persona que la de la Lista.

    🔑 Dlx, 03/10/2026 («8. A» y «9. A»): en DDF, «CARLOS🇪🇨» es Carlosss —@carlosss.mc23, ecuatoriano, dueño de DDF—
    y no el Carlos 🇲🇽 de la Lista, que ni está en ese servidor; «NUMBER🇻🇪» es Number VE y no Number 🇺🇾. El lector
    los juntaba porque el nombre coincide: el Carlos mexicano se llevaba 20.000 puntos de dos campeonatos ajenos.
    Lo decide Dlx y vive en `akas_a_mano.json` (`por_servidor`); se compara el nombre sin bandera, también adentro de
    un equipo. Como el ciclo reprocesa la temporada entera, los eventos viejos se corrigen en la corrida siguiente.
    """
    # 🪪 la cuenta que se anotó a este evento dice más que la regla del servidor: ver `de_la_cuenta()`
    filas = con_su_cuenta(filas, cuenta)
    m = (_otros_por_servidor() if mapa is None else mapa).get(sv) or {}
    if not m:
        return filas
    return _en_cada_nombre(filas, lambda p: m.get(E.norm(p), p))


#: cómo `_partes()` separa a los integrantes: «+», «,», «&», « y » y el guion con un espacio antes
_SEP_PARTES = r'(\s*[,+&]\s*|\s+[yY]\s+|\s+-\s*)'


def _partes(x, f):
    """`x` con `f` aplicada a cada integrante: «INN🇦🇷&CARLOS🇪🇨» -> `f('INN🇦🇷') & f('CARLOS🇪🇨')`.

    🔗 TAMBIÉN « y »: un equipo escrito «KUN Y CARLOS» (la #602 de DDS, 12/11/2026) se parte en KUN + CARLOS DESPUÉS
    de esto, así que sin la « y » acá «CARLOS» nunca se miraba solo y la regla de DDS no lo alcanzaba: el paso 0c lo
    corregía y el lector, al releer la llave en la misma corrida, lo volvía a escribir. Sólo cambia una parte que `f`
    cambia: un nombre con « y » que `f` no conoce queda igual.

    ➖ Y EL GUION CON UN ESPACIO ANTES (12/11/2026): la FDS escribe la pareja «okam🇨🇷 -sosa🇺🇾» y «Scot 🇵🇪 - Sosa 🇺🇾».
    Sin partir ahí, la regla de Sosa (`quien`) y la de la bandera veían UN nombre con dos banderas y no lo tocaban, y
    después el motor separaba «-sosa» por su cuenta y le daba el campeonato de la #527 a Sosa 🇦🇷. Sólo con el espacio
    antes: «Leonar-T» y «VALLES-T» son un nombre."""
    partes = re.split(_SEP_PARTES, str(x or ''))
    return ''.join(p if i % 2 else f(p) for i, p in enumerate(partes))


#: 🔴 las notas que nombran a una persona del lado y le cambian lo que cobra: «Walk-in N: X», «Revivido: X»,
#: «Drafteado: X» y «Pokemon: X» (`marcar_walkins()`, `marcar_revividos()`, `marcar_pokemones()`). El motor resuelve
#: ese X contra la Lista por su cuenta, así que tiene que decir lo mismo que el lado: ver `_en_cada_nombre()`.
#: ⚠️ «Sin integrantes: X» NO va: no nombra a una persona sino a un lado que no es nadie, y el motor lo compara con el
#: lado TAL CUAL (`motor._clave_lado()`); en #527 (FDS) esa nota todavía dice «okam🇨🇷 -sosa🇺🇾» y el lado ya es
#: «OKAM, .SosaATR», y renombrarla podía dejar sin pagar a la pareja campeona
NOTA_CON_NOMBRE = re.compile(r'((?:walk-in\s+\d+|revivido|drafteado|pokemon)\s*:\s*)([^;|]+)', re.I)


def _nombres_de_fila(fila):
    """Los textos con nombres de una fila: los lados, el ganador, el `cobra: X`, «también pasa:» y las notas que
    nombran a una persona (`NOTA_CON_NOMBRE`)."""
    out = [fila.get(k) for k in ('ladoA', 'ladoB', 'ganador') if fila.get(k)]
    notas = str(fila.get('notas') or '')
    out += [q.group(2) for q in re.finditer(r'(cobra\s*:\s*)([^;|]+)', notas, re.I)]
    # ⚠️ «también pasa:» se corta también en «·», como en el motor (20/11/2026): es como se pega al final de cada nota
    # la ruta del evento (« · cuenta nueva, con su anuncio», `RUTA_CUENTA_NUEVA`)
    out += [x.strip() for q in re.finditer(r'(también pasa\s*:\s*)([^;|·]+)', notas) for x in q.group(2).split(' / ')]
    out += [q.group(2) for q in NOTA_CON_NOMBRE.finditer(notas)]
    return out


def _en_cada_nombre(filas, f):
    """Las filas con `f` aplicada a cada integrante de cada nombre (ver `_partes()`): los lados, el ganador, el
    `cobra: X`, «también pasa:» y las notas que nombran a una persona (`NOTA_CON_NOMBRE`)."""
    def cambia(x):
        return _partes(x, f)
    for fila in filas:
        for k in ('ladoA', 'ladoB', 'ganador'):
            if fila.get(k):
                fila[k] = cambia(fila[k])
        # 🔴 Y LAS NOTAS QUE NOMBRAN A UNA PERSONA (auditoría del 19/11/2026): el lado se renombraba y la nota no, así
        # que el motor le aplicaba la nota a otro. #493 (FFA, 20/10): «Drafteado: asura 🇯🇵» con el lado ya «AKARK» —
        # AKARK cobraba 1.750 y no 3.000—; #629 (ACAD, 13/11): «Revivido: Damián 🇵🇪» iba al Damian de la Lista y no a
        # Dominick (2.500 y no 3.750); #486 (DDF, 18/10): «Drafteado: CARLOS🇪🇨» no era Carlosss, que salía semifinal y
        # no campeón; y #529 (FDS, 26/10): «Walk-in 1: Sosa» y «Walk-in 1: Luck» no alcanzaban a .SosaATR ni a Lucky.
        # El mismo `cambia()` que los lados, así que dice lo mismo que ellos. Ver `NOTA_CON_NOMBRE`
        if NOTA_CON_NOMBRE.search(str(fila.get('notas') or '')):
            fila['notas'] = NOTA_CON_NOMBRE.sub(lambda q: q.group(1) + cambia(q.group(2)), fila['notas'])
        # y el `cobra: X` de la nota: el motor lo busca en la Lista sin saber del servidor, así que «cobra: Yo mc»
        # le pagaba al «Yo mc» de la ACADEMIA y no a Cronox (DEM UZBEKISTAN, FFA, 07/10/2026)
        if 'cobra' in str(fila.get('notas') or '').lower():
            fila['notas'] = re.sub(r'(cobra\s*:\s*)([^;|]+)', lambda q: q.group(1) + cambia(q.group(2)),
                                   fila['notas'], flags=re.I)
        # 🏆 y los demás que pasan de un grupo (14/10/2026): son nombres de ese servidor como los de los lados
        if TAMBIEN_PASA in str(fila.get('notas') or ''):
            # (cortado también en «·», como `_nombres_de_fila()`, y con el espacio de antes del «·» en su lugar)
            fila['notas'] = re.sub(r'(también pasa\s*:\s*)([^;|·]+)',
                                   lambda q: q.group(1) + ' / '.join(cambia(x.strip()) for x in q.group(2).split(' / '))
                                   + q.group(2)[len(q.group(2).rstrip()):],
                                   fila['notas'])
    return filas


# ── 🪪 MANDA LA CUENTA QUE SE ANOTÓ A ESE EVENTO (02/01/2027) ─────────────────────────────────────────────────────────
#
# 🔑 Dlx: «hay muchos agus: lo que importa es el ID de Discord o su username, y así se guarda». En Urban «Agustin» es
# AGUSTÍN51K 🇨🇱 (`por_servidor`), y esa regla no mira la bandera: el 01/01/2027 «AGUSTIN🇺🇾» de las #872, #873, #874 y #875
# era EIDP —se anotó su cuenta, «Agustín la reliquia 🇺🇾», y la de AGUSTÍN51K no; DXG lo dijo en el chat: «puso a agustin
# chileno como el uruguayo»— y el chileno cobró un campeonato ajeno. En la #838 (FFA, 27/11) «GianLaMaldad» gana octavos y
# juega cuartos como «GIAN», que es otra persona de la Lista; y «agustin reliquia», como «AGUSTIN», que por los AKAs es Agus.
#
# La inscripción es lo único que escribe la propia persona: su cuenta, el nombre con que va a competir y su bandera. Cuando UNA
# sola cuenta de las que se anotaron a ESE evento se llama así, o empieza así, es ella, antes que la regla del servidor, los AKAs
# y la Lista. Medido sobre 4.443 nombres de 393 llaves de la T1: cambia 15, y 10 ya los había corregido otra regla (o Dlx)
# hacia la MISMA persona. Con estas guardas:
#   · la inscripción es de la persona que el sistema ya conoce por ese nombre: la de DXG «agustin 🇨🇱» en la #874 es DXG anotando
#     a otro;
#   · el comienzo de un nombre, desde CUENTA_PREFIJO letras, y sólo si nadie se anotó con el nombre exacto ni hay en esa ronda otro
#     que se le parezca más («AGUS» y «AGUSTIN» en la #442: «Agustín la reliquia» es el segundo);
#   · si la llave y la inscripción traen bandera, es la misma. Y si es también la del de siempre, no se le quita por uno que sólo
#     empieza igual;
#   · si a una de las dos le falta, hace falta algo más: que la persona de siempre ya esté en ESA ronda con otro nombre (la #838
#     tiene «AGUS» y «AGUSTIN» en cuartos: AGUSTIN no puede ser Agus), o que no se haya anotado, ese nombre no sea el suyo de la
#     Lista y la cuenta que sí se anotó no salga en la llave con su nombre entero («GIAN» de la misma #838, donde «GianLaMaldad»
#     ya jugó octavos, no se sabe: queda como estaba);
#   · no está ya en esa ronda con otro nombre: dos lados de la misma ronda son dos personas;
#   · lo que Dlx decidió para ESE evento (`decidir.quien_en_evento()`), un troll o una unión deshecha no se tocan.

#: el comienzo del nombre con que se anotó: «Agustin» de «Agustín la reliquia», «GIAN» de «GianLaMaldad»
CUENTA_PREFIJO = 4

_HIST_B = [None]


def _inscripciones_con_bandera(sv, hist=None):
    """`[(ms, cuenta, nombre normalizado, {países})]` de `sv`, de `datos/inscritos_hist.json` (o de `hist`, el self-check)."""
    def fila(f):
        b = str(f[4] or '').lower() if len(f) > 4 else ''
        return ((int(f[0]) >> 22) + 1420070400000, str(f[2]), E.norm(f[3]), frozenset(b[i:i + 2] for i in range(0, len(b) - 1, 2)))
    if hist is not None:
        return [fila(f) for f in hist if (f[1] or '') == sv and str(f[0]).isdigit() and f[2] and E.norm(f[3])]
    if _HIST_B[0] is None:
        out = collections.defaultdict(list)
        try:
            with io.open(os.path.join(BASE, 'datos', 'inscritos_hist.json'), encoding='utf-8') as fh:
                for f in (json.load(fh) or {}).get('filas') or []:
                    if len(f) >= 4 and str(f[0]).isdigit() and f[2] and E.norm(f[3]):
                        out[f[1] or ''].append(fila(f))
        except (OSError, ValueError):
            pass
        _HIST_B[0] = dict(out)
    return _HIST_B[0].get(sv) or []


def _base_cuenta():
    """`(idx, lista, nombres, paises)` de la Lista para `de_la_cuenta()`: los de `_personas_base()`, `_nombre_de_persona()` y el país
    de cada persona (`{persona: 'uy'}`)."""
    idx, lista = _personas_base()
    pad, _firmas = _datos_bandera()
    paises = {('id:%s' % did) if did else ('n:%s' % E.norm(nom)): cc for nom, cc, did in pad.values()}
    return idx, lista, _nombre_de_persona(), paises


class DeLaCuenta(dict):
    """`{(nombre normalizado, bandera): (persona, nombre en la Lista)}` (`de_la_cuenta()`), con `separar`: los nombres que en esta
    llave son de dos personas y los distingue la bandera, para `escuchar.resolver()` y `marcar_revividos()`."""
    separar = frozenset()


def de_la_cuenta(llaves, sv, hist=None, decididos=None, mapa=None, quien=None, base=None):
    """🪪 Los nombres de este evento (`llaves`, sus mensajes) que son de otra persona que la de siempre, porque lo dice la cuenta que
    se anotó a ÉL: `{(nombre normalizado, bandera): (persona, nombre en la Lista)}`, vacío si no hay ninguno. Ver arriba.

    La bandera va como la escribe la llave («uy», o '' si no trae), y cada forma de escribirlo lleva su entrada: en la #872 están
    «AGUSTIN🇨🇱» y «AGUSTIN🇺🇾», y son dos. `base` —opcional—, la Lista de las pruebas (`_base_cuenta()`)."""
    nada = DeLaCuenta()
    v = _ventana_evento(llaves)
    if not v:
        return nada
    anot, cerca = collections.defaultdict(set), set()
    for t, did, n, b in _inscripciones_con_bandera(sv, hist):
        if v[0] <= t <= v[1]:
            anot[did].add((n, b))
        # el que se anotó tarde, con la llave ya puesta, también se anotó: alcanza para no cambiar su nombre
        if v[0] <= t <= v[1] + GRAFIA_VENTANA_H * 3600000:
            cerca.add('id:%s' % did)
    if not anot:
        return nada
    q = quien or personas(sv)
    idx, lista, nombres, paises = base or _base_cuenta()
    alias_sv = (_otros_por_servidor() if mapa is None else mapa).get(sv) or {}
    decididos = decididos or {}
    # quién se anotó, con un nombre que ya es suyo: una cuenta que anota a otros no dice quién es nadie
    mios = {}
    for did, xs in anot.items():
        p = 'id:%s' % did
        if p in lista and nombres.get(p):
            suyos = [(n, b) for n, b in xs if p in q(n)]
            if suyos:
                mios[p] = suyos
    if not mios:
        return nada
    anotados = {n for xs in anot.values() for n, _b in xs}
    rondas = []
    for h in llaves:
        # una llave de vidas o la que llega resuelta de #veredictos no se lee por rondas
        if h.get('vidas') or not h.get('texto'):
            continue
        try:
            for ronda, bats in E.rondas_de(E.plano(h['texto'])):
                ns = []
                for b in bats:
                    for x in b:
                        x = E.HISTORIA.sub('', str(x or ''))
                        # el que entero ya es alguien, o se anotó así, no es un equipo: «PARK - JI SUNG🇰🇷» (#431, FFA)
                        solo = E.norm(x) in anotados or bool(q(E.norm(x)))
                        for p in [x] if solo else re.split(_SEP_PARTES, x)[::2]:
                            k = E.norm(p)
                            if k:
                                ns.append((k, frozenset(_cc_de(z) for z in E._banderas(p))))
                rondas.append(ns)
        except Exception:                                # noqa: BLE001
            continue
    todos = {x for ns in rondas for x in ns}
    out = DeLaCuenta()
    for k, bs in sorted(todos, key=lambda x: (x[0], sorted(x[1]))):
        if k in decididos or len(bs) > 1 or len(k) < 3:
            continue
        donde = [ns for ns in rondas if (k, bs) in ns]
        exactos, empiezan = {}, {}
        for p, suyos in mios.items():
            for n, b in suyos:
                if (bs and b and not bs & b) or not (n == k or (len(k) >= CUENTA_PREFIJO and n.startswith(k))):
                    continue
                if n != k and any(len(k2) > len(k) and k2.startswith(k) and n.startswith(k2) for ns in donde for k2, _b in ns):
                    continue
                d = exactos if n == k else empiezan
                d[p] = d.get(p) or bool(bs & b)
        if exactos:
            cands = exactos
            # el exacto sin bandera y otro que empieza igual CON la bandera de la llave: no se sabe cuál de los dos
            if not any(exactos.values()) and any(ok for p, ok in empiezan.items() if p not in exactos):
                continue
        else:
            cands = empiezan
        if len(cands) != 1:
            continue
        p, bandera = next(iter(cands.items()))
        # la persona de siempre: la de la regla del servidor, o la que da el sistema
        de = alias_sv.get(k)
        hoy = ((idx.get(E.norm(de)) or set()) & lista) if de else set(q(k))
        if p in hoy or k == E.norm(nombres[p]) or not _se_puede_unir(k, k, nombres[p]):
            continue
        # la bandera también es la del de siempre: sólo si el otro se anotó con ese nombre exacto y el de siempre no se anotó
        if bandera and bs & {paises.get(x) for x in hoy} and (cands is empiezan or hoy & cerca):
            continue
        # ya está en esa ronda con otro nombre: son dos
        if any(k2 != k and p in q(k2) for ns in donde for k2, _b in ns):
            continue
        if not bandera and not any(k2 != k and hoy & q(k2) for ns in donde for k2, _b in ns):
            # nada dice que no sea el de siempre: sólo si ése no se anotó, no se llama así, y el otro no sale con su nombre entero
            if (hoy & cerca or any(E.norm(nombres.get(x)) == k for x in hoy)
                    or any(k2 != k and p in q(k2) for k2, _b in todos)):
                continue
        out[(k, ''.join(sorted(bs)))] = (p, nombres[p])
    out.separar = frozenset(k for k, _b in out if len({(out.get((k, ''.join(sorted(b)))) or ('', ''))[0]
                                                       for k2, b in todos if k2 == k and b}) > 1)
    return out


def cuenta_de_grupo(llaves, nombre, sv, fecha, hist=None):
    """`de_la_cuenta()` de un evento entero, con lo que Dlx ya decidió para él. Nunca frena la lectura: sin ella se lee como antes."""
    try:
        import decidir as DEC
        dec = DEC.quien_en_evento(nombre, sv, fecha) or {}
        return de_la_cuenta(llaves, sv, hist=hist, decididos={k.split('|')[0] for k in dec})
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no se pudo mirar quién se anotó a %s (%s)' % (str(nombre)[:40], str(e)[:80]))
        return DeLaCuenta()


def _clave_cuenta(x):
    """`(nombre normalizado, bandera)` de un nombre como lo escribe la llave: la clave de `de_la_cuenta()`."""
    x = E.HISTORIA.sub('', str(x or ''))
    return E.norm(x), ''.join(sorted({_cc_de(b) for b in E._banderas(x)}))


def con_su_cuenta(filas, cuenta):
    """Las filas con los nombres de `cuenta` (`de_la_cuenta()`) cambiados por el de la Lista, también adentro de un equipo y en
    las notas que nombran a alguien (`_en_cada_nombre()`)."""
    if not filas or not cuenta:
        return filas
    return _en_cada_nombre(filas, lambda p: (cuenta.get(_clave_cuenta(p)) or ('', p))[1])


# ── 🔤 LA GRAFÍA CORTA O CON UNA LETRA CAMBIADA (auditoría del 19/11/2026, punto 20) ─────────────────────────────────
#
# 🔴 «LANCER L🇻🇪» COBRABA COMO ALGUIEN QUE NO EXISTE. En la (sin titulo) de LKR del 17/11 (#659) perdió los cuartos
# con Nc-Nacho y sus 2.000 quedaron en un nombre nuevo, sin siquiera una pregunta en ✅ Decidir, cuando Dlx había
# decidido ese mismo día que en LKR «Lancer» es Player (`por_servidor`) y la cuenta de Player se había anotado «Lancer
# lirical🇻🇪» 11 minutos antes de la llave. `otro_en_servidor()` pide el nombre exacto, y «lancerl» no es «lancer».
# En la CHOP COMPE CEO V.3 (#648, CH, 15/11) el octavo «OJITOS vs LVEL» quedó sin ganador y «SOUL B» entró a cuartos
# como walk-in: la cuenta de Soulb se había anotado «Ojitos melancólicos 🇨🇱» dos minutos antes.
#
# ⚠️ PERO «UN ALIAS Y UNA LETRA» SOLO ES RUIDO: medido sobre los «Nombre desconocido» pendientes del 19/11, contra los
# alias de `akas.json` daba al menos ocho falsos —METRA→«letra» (Adriagner), MANU→«danu» (Vilca), ANDER→«jander»
# (Ambidextro), 123→«223» (Six), PRV→«prr» (Hassan), KUN→«kur» (Jult), tkl→«ckl» (BNA), VECA→«vela» (Velatz)—. Por eso
# acá la grafía se acepta SÓLO contra dos cosas, y siempre con una segunda prueba en la llave:
#   · un alias de ESE servidor (`por_servidor`, lo decide Dlx), cuando esa persona se anotó con su cuenta para ESTE
#     evento y no juega en la llave con otro nombre: el nombre de la llave juega en su lugar;
#   · la inscripción de ESTE evento, de una cuenta que en el evento anotó un solo nombre —una que anota a otros no
#     dice quién es quién: la de Soulb anotó a Abel 🇦🇷 en LKR— y que no es el de otra persona de la Lista. Con la
#     misma prueba de arriba (`grafias_del_evento()`), o con la de `quien_con_grafias()`: que ese nombre desaparezca
#     justo cuando entra, como walk-in, la persona de esa cuenta.
# Y con letras suficientes: un nombre de 3 o 4 letras a una de otro es otro nombre, no un tipeo («123» y «223»).
#
# 🔴 UNA INSCRIPCIÓN SUELTA CON OTRO NOMBRE NO ES UN DISFRAZ (revisión del 20/11/2026). La regla de arriba daba por buena
# la inscripción de una cuenta con un nombre que no es el suyo, y el repo ya decía lo contrario: `decidir.dos_nombres()`
# (2.49, con el «sí» de Dlx) pide dos pruebas porque «una inscripción suelta con otro nombre es casi siempre alguien
# anotando a un amigo» —Player a «Steven» en la COMPE DEL VACILE 1 (#368, URBF, 28/09)—, y `_inscripciones_solas()` y
# `indiceVivo()` de `avisos.js` toman por anotador a la cuenta que usa dos nombres. «Que el dueño no juegue con otro
# nombre» no separa al amigo del disfraz: en los dos casos el dueño no juega. Medido sobre `llaves_t1.json` con estos
# `_objetivos()`: «Stevenn🇨🇴» pasaba a Player en #368; «LARIX🇦🇷» a Terry en TORNEOS (#620, LKR, 05/11), cuando para
# el sistema «larrix» es Filozico; «Nitroo🇨🇱» a Hedorah en #654 (LKR, 16/11), y «nitro» lo anotaron otras dos cuentas.
# Por eso, en los objetivos de inscripción (`_objetivos()`):
#   (a) nunca un nombre que el sistema le da a OTRA persona (`personas(sv)`): «larrix» es Filozico;
#   (b) nunca uno que anotaron dos cuentas o más en ese servidor, desde siempre hasta que terminó el evento
#       (`firmas_hasta()`): «nitro», «kodigo»;
#   (c) y para la fila (`grafias_del_evento()`), sólo la grafía de un nombre que el sistema YA le da a esa persona
#       —la Lista, los AKAs o la inscripción de su propia cuenta (`personas(sv)`)—: así la grafía nunca confía más que
#       el nombre exacto, que antes quedaba desconocido mientras su abreviatura sí era alguien («Lobo Estepario» y
#       «LOBO E.»). «Mr Still Billin» es Over porque «Mr Still Ballin» ya es Over en los AKAs (#479), «CEEGE» es IFX
#       por «Ceegee» (#372), y «LANCER L» es Player por el alias de LKR (#659); «wei shenlong» (#416) y «LOBO E.» (LKR,
#       10/11) vuelven a ✅ Decidir con su pista.
# La progresión (`quien_con_grafias()`) se queda sin (c): su segunda prueba —que el nombre desaparezca justo donde entra
# esa persona como walk-in— sí separa al amigo, que no se va de la llave cuando entra el dueño. Con (a) y (b), «OJITOS»
# sigue siendo Soulb en la #648.

#: el comienzo de otro nombre, desde estas letras: «OJITOS» de «Ojitos melancólicos», «LOBO E.» de «Lobo Estepario»
GRAFIA_PREFIJO = NB.GRAFIA_PREFIJO
#: una letra de diferencia, desde estas —las de `decidir.TIPEO_MIN`—: «Park ji sunk» y «Park-Ji Sung», «LANCER L» y
#: el alias «Lancer»
GRAFIA_LETRA = NB.GRAFIA_LETRA
#: 🤝 las dos reglas viven en `bot/nombres.py` desde el 19/12/2026: el lector de ligas usa las mismas
una_letra, grafia_cerca = NB.una_letra, NB.grafia_cerca


#: las inscripciones de ESTE evento: las del servidor desde estas horas antes de la llave hasta su última edición. LKR
#: hace eventos cada hora: la cuenta de Player se anotó «player» a las 8:47 PM y «Lancer lirical» a las 9:39 PM del
#: 17/11, y la #659 se publicó a las 9:50 PM; con dos nombres en la ventana, esa cuenta no cuenta como inscripción
GRAFIA_VENTANA_H = 3


_HIST = [None]


def _hist_por_sv():
    """`{sv: [(ms, cuenta, nombre)]}` de `datos/inscritos_hist.json`, que guarda cada inscripción aunque el organizador
    vacíe el canal: sin él, el resultado de releer una llave cambiaría cuando su inscripción se cae de las 4.000 de
    `anuncios.json`. Una pareja no está (`autoidentificar.fila_hist()`). Se lee una vez."""
    if _HIST[0] is None:
        out = collections.defaultdict(list)
        try:
            with io.open(os.path.join(BASE, 'datos', 'inscritos_hist.json'), encoding='utf-8') as f:
                filas = (json.load(f) or {}).get('filas') or []
        except (OSError, ValueError):
            filas = []
        for f in filas:
            if len(f) >= 4 and str(f[0]).isdigit() and f[2] and E.norm(f[3]):
                out[f[1] or ''].append(((int(f[0]) >> 22) + 1420070400000, str(f[2]), E.norm(f[3])))
        _HIST[0] = dict(out)
    return _HIST[0]


def _ventana_evento(llaves):
    """`(desde, hasta)` en ms: de `GRAFIA_VENTANA_H` horas antes de la primera llave a la última vez que se tocó una.
    `None` si las llaves no dicen cuándo."""
    ts = [m for h in llaves or () for m in (_ms_de(h.get('cuando')), _ms_de(h.get('editado'))) if m]
    if not ts:
        return None
    return min(_ms_de(h.get('cuando')) or min(ts) for h in llaves) - GRAFIA_VENTANA_H * 3600000, max(ts)


def _filas_hist(sv, hist=None):
    """`[(ms, cuenta, nombre normalizado)]` de `sv`: las de `datos/inscritos_hist.json`, o las de `hist` (el self-check)."""
    if hist is None:
        return _hist_por_sv().get(sv) or ()
    return [((int(f[0]) >> 22) + 1420070400000, str(f[2]), E.norm(f[3])) for f in hist
            if (f[1] or '') == sv and str(f[0]).isdigit() and f[2] and E.norm(f[3])]


def inscritos_del_evento(sv, llaves, hist=None):
    """`{cuenta: {nombres normalizados}}`: quién se anotó en `sv` para el evento de `llaves` y con qué nombres.

    El evento va de `GRAFIA_VENTANA_H` horas antes de la primera llave hasta la última vez que se tocó una. `hist`
    —opcional, para el self-check— son filas como las de `datos/inscritos_hist.json`."""
    v = _ventana_evento(llaves)
    if not v:
        return {}
    out = collections.defaultdict(set)
    for t, did, n in _filas_hist(sv, hist):
        if v[0] <= t <= v[1]:
            out[did].add(n)
    return dict(out)


def firmas_hasta(sv, llaves, hist=None):
    """`{nombre normalizado: {cuentas}}`: qué cuentas anotaron cada nombre en `sv`, desde siempre hasta que terminó el
    evento de `llaves`. Hasta el evento y no hasta hoy, para que releer la llave dé lo mismo dentro de un mes."""
    v = _ventana_evento(llaves)
    out = collections.defaultdict(set)
    for t, did, n in (_filas_hist(sv, hist) if v else ()):
        if t <= v[1]:
            out[n].add(did)
    return dict(out)


_NOMBRE_DE = [None]


def _nombre_de_persona():
    """`{persona: nombre en la Lista}`, con la persona como la escribe `personas()` (`id:<cuenta>` o `n:<nombre>`).
    Una persona con dos nombres distintos en la Lista no tiene ninguno: no se elige."""
    if _NOMBRE_DE[0] is None:
        out = {}
        try:
            import construir_padron as PAD
            filas = PAD.cargar() or []
        except Exception:                                # noqa: BLE001
            filas = []
        for x in filas:
            p = ('id:%s' % x['discord_id']) if x.get('discord_id') else ('n:%s' % E.norm(x.get('raw') or ''))
            if p in ('n:', 'id:') or not x.get('raw'):
                continue
            out[p] = x['raw'] if out.get(p, x['raw']) == x['raw'] else None
        _NOMBRE_DE[0] = out
    return _NOMBRE_DE[0]


def _objetivos(sv, ev_insc, alias_sv=None, firmas=None, conocido=False):
    """`[(nombre normalizado, persona, por qué)]`: contra qué se acepta una grafía en ESTE evento. Ver arriba.

    Sin `alias_sv`, sólo las inscripciones del evento; con él, también los alias de ese servidor de quien se anotó.
    `firmas` (`firmas_hasta()`) saca el nombre que anotaron dos cuentas o más —(b), revisión del 20/11/2026—, y
    `conocido` deja sólo el que el sistema ya le da a esa persona —(c), para la fila—. (a) va siempre."""
    idx, lista = _personas_base()
    q = personas(sv)
    out = []
    for did, ns in ev_insc.items():
        p = 'id:%s' % did
        if len(ns) != 1 or p not in lista:
            continue
        n = next(iter(ns))
        # ⚠️ y lo escrito no es OTRA persona de la Lista: entonces anotó a un amigo, no se disfrazó (como
        # `gente_evento._quien_jugo()`, 17/11/2026, «Motera»)
        if ((idx.get(n) or set()) & lista) - {p}:
            continue
        # 🔴 (a) ni de otra persona para el sistema: «larrix» es Filozico (su cuenta lo anotó tres veces en LKR), y
        # Terry lo anotó una sola, en TORNEOS (#620, 05/11)
        ps = set(q(n))
        if ps - {p}:
            continue
        # 🔴 (b) ni un nombre que anotaron dos cuentas o más hasta el evento: «nitro» en LKR (#654, 16/11)
        if firmas is not None and len(firmas.get(n) or ()) > 1:
            continue
        # 🔴 (c) para la fila, sólo lo que el sistema ya sabe de esa persona: «steven» no es Player (#368)
        if conocido and p not in ps:
            continue
        out.append((n, p, 'su cuenta se anotó «%s» para este evento' % n))
    for a, r in (alias_sv or {}).items():
        ps = (idx.get(E.norm(r)) or set()) & lista
        if len(ps) != 1:
            continue
        p = next(iter(ps))
        if p.startswith('id:') and p[3:] in ev_insc:
            out.append((a, p, 'en %s «%s» es %s, y se anotó para este evento' % (sv, a, r)))
    return out


def _desconocido(k, quien, alias_sv=None):
    """¿El nombre normalizado `k` es de nadie? Ni de la Lista ni de los AKAs, ni de una inscripción de su cuenta, ni un
    alias de ese servidor —ése lo cambia `otro_en_servidor()`, exacto—."""
    return bool(k) and k not in E._personas() and k not in (alias_sv or {}) and not (quien and quien(k))


_NO_TOCAR = [None]


def _lo_que_dijo_dlx():
    """`(trolls, uniones deshechas)` de ✅ Decidir (`decidir.no_rankear()`, `decidir.pares_deshechos()`): un nombre
    que Dlx marcó «Es un troll» no se vuelve una persona, y una unión que deshizo no se vuelve a hacer por acá."""
    if _NO_TOCAR[0] is None:
        try:
            import decidir as DEC
            _NO_TOCAR[0] = (set(DEC.no_rankear() or ()), {tuple(x) for x in DEC.pares_deshechos() or ()})
        except Exception:                                # noqa: BLE001
            _NO_TOCAR[0] = (set(), set())
    return _NO_TOCAR[0]


def _se_puede_unir(k, t, real):
    """¿Nada de lo decidido impide que `k` (escrito) sea `real` por la grafía `t`? Ni troll, ni unión deshecha, ni un
    par «no confundir» de `akas.json` (`Blood`/`Bloody`).

    🔴 NI EN LO ESCRITO NI EN LO INSCRIPTO (revisión del 20/11/2026). Se miraba sólo `k`, y la grafía lo esquivaba: Dlx
    marcó «Los dueños de tu burra» como troll (`no_rankear`), la cuenta de Prodigy lo anotó en la #405 (FFA, 05/10) como
    nombre de pareja, y «LOS DUEÑOS DE TU BURR» pasaba a Prodigy por prefijo. Hoy no está en ninguna llave cargada."""
    trolls, deshechos = _lo_que_dijo_dlx()
    r = E.norm(real)
    dist = E._distintos()
    return (k not in trolls and t not in trolls and (k, r) not in deshechos and (t, r) not in deshechos
            and frozenset((k, r)) not in dist and frozenset((k, t)) not in dist)


def quien_con_grafias(quien, sv, llaves, hist=None, decididos=None):
    """🔤 `quien` (`personas()`) que, para el nombre que no conoce, da la persona que se anotó para ESTE evento con un
    nombre del que ése es una grafía corta o con una letra cambiada. Ver arriba, punto 20.

    Es para `escuchar.resolver()`, y la segunda prueba la pone él: sólo une a quien no aparece en la ronda siguiente
    con su nombre con UNO de esa ronda que nadie explica por su nombre y que es la misma persona. En la CHOP COMPE CEO
    V.3 (#648, CH, 15/11): «OJITOS» no sigue después de octavos y en cuartos aparece «SOUL B», que no jugó octavos; la
    cuenta de Soulb se anotó «Ojitos melancólicos 🇨🇱» a las 9:02 PM y la llave es de las 9:04. Pasa OJITOS, con el
    nombre de cuartos: Lvel cobra sus octavos (no tenía nada) y Soulb los cuartos enteros (cobraba la mitad, walk-in).

    🔴 REVISIÓN DEL 20/11/2026, tres cosas:
      · los objetivos sin (a) ni (b) —ver arriba—: «LARIX🇦🇷» de TORNEOS (#620) no es Terry, y «Nitroo🇨🇱» de la #654
        no es Hedorah;
      · NI UN NOMBRE QUE DLX DECIDIÓ PARA ESTE EVENTO (`decididos`, `decidir.quien_en_evento()`), como en
        `grafias_del_evento()`. Acá hacía más falta: `resolver()` le pone el nombre de la ronda siguiente —OJITOS pasa
        a «SOUL B» en su fila de octavos—, y después `otro_en_evento()` ya no encuentra el nombre para aplicar lo que
        Dlx dijo;
      · ⚠️ Y EL NOMBRE EXACTO DE LA INSCRIPCIÓN NO, aunque eso deje una incoherencia: la abreviatura se une y el nombre
        entero no —`grafia_cerca()` no da nada si son iguales, y `personas()` deja afuera a la cuenta que anota dos
        nombres—, así que una llave con «OJITOS» y «Ojitos melancólicos» partiría a la misma persona en Soulb y un
        desconocido (hoy no hay ninguna así). Se probó unir también el exacto con la misma prueba, y `comparar_lector`
        mostró el problema: en RAP SIN GROSERIAS 4 (#591, FDS, 08/11) la cuenta de Scot anotó «Santiki» 26 minutos
        antes, «Santiki 🇦🇷» gana cuartos (✅ Decidir) y Scot entra en semis de walk-in, y la progresión los juntaba.
        Para la revisión del 20/11 ése es uno de los casos donde el dueño de la cuenta juega aparte, o sea dos
        personas: quién es Santiki lo dice Dlx, no un walk-in.
    ⚠️ EN VIVO NO ES ASÍ, A PROPÓSITO: el vigía (`avisos.js`, `indiceVivo()`) y la página reconocen sólo el nombre
    exacto, y nunca a una cuenta que anota dos nombres. No tienen `inscritos_hist` ni corren esto, así que en la #648
    la llave en vivo muestra OJITOS sin ganador y a SOUL B como walk-in, y la cargada a SOUL B ganando octavos. Es la
    dirección segura: en vivo no se le da a nadie lo que no es suyo, y lo que cobra lo decide el ciclo.
    """
    obj = _objetivos(sv, inscritos_del_evento(sv, llaves, hist), firmas=firmas_hasta(sv, llaves, hist))
    if not obj:
        return quien
    nombres = _nombre_de_persona()
    decididos = decididos or {}

    def q(nombre):
        ps = quien(nombre) if quien else frozenset()
        k = E.norm(nombre)
        if ps or not _desconocido(k, None) or k in decididos:
            return ps
        cands = {p for t, p, _por in obj if grafia_cerca(k, t) and nombres.get(p)
                 and _se_puede_unir(k, t, nombres[p])}
        return frozenset(cands) if len(cands) == 1 else frozenset()
    return q


def grafias_del_evento(filas, sv, llaves, plantel=(), quien=None, hist=None, mapa=None, decididos=None):
    """🔤 `(filas, cambios)`: el nombre que nadie conoce, cambiado por la persona de la que es una grafía corta o con
    una letra cambiada, si la prueba alcanza. Ver arriba, punto 20. `cambios` son `[(lo escrito, persona, por qué)]`.

    La segunda prueba, en la llave: que esa persona no juegue en ella con ningún otro nombre (`plantel`, el de todo el
    grupo, más los nombres de las filas) —entonces el nombre de la llave juega en su lugar— y que ningún otro nombre
    del evento sea también una grafía de ella. En la #659, «LANCER L🇻🇪» pasa a Player: el alias de LKR «Lancer», la
    cuenta de Player anotada para el evento, y Player no está en la llave con otro nombre.

    🔴 Y LA INSCRIPCIÓN, SÓLO SI EL SISTEMA YA LE DA ESE NOMBRE A ESA PERSONA (revisión del 20/11/2026, (c) de arriba):
    esa segunda prueba no separa al amigo del disfraz. «Stevenn🇨🇴» pasaba a Player en la #368 y «LOBO E.🇲🇽» a Mc Glock
    en la (sin titulo) de LKR del 10/11 —su cuenta anotó también «Kodigo 🇦🇷», que anotaron cuatro cuentas—. El alias de
    ESE servidor sigue como estaba: ése lo decidió Dlx.
    """
    alias_sv = (_otros_por_servidor() if mapa is None else mapa).get(sv) or {}
    q = quien or personas(sv)
    obj = _objetivos(sv, inscritos_del_evento(sv, llaves, hist), alias_sv, firmas=firmas_hasta(sv, llaves, hist),
                     conocido=True)
    if not obj or not filas:
        return filas, []
    nombres = _nombre_de_persona()
    # ⚠️ y lo que Dlx dijo de ESTE evento manda (`otro_en_evento()`, que corre después): ese nombre no se toca
    if decididos is None:
        try:
            import decidir as DEC
            decididos = DEC.quien_en_evento(*_del_evento(filas)) or {}
        except Exception:                                # noqa: BLE001
            decididos = {}
    escritos = {}
    for fila in filas:
        for x in _nombres_de_fila(fila):
            for p in re.split(_SEP_PARTES, str(x or ''))[::2]:
                if E.norm(p):
                    escritos.setdefault(E.norm(p), p.strip())
    todos = set(plantel or ()) | set(escritos)
    elegidos = {}
    for k in escritos:
        if not _desconocido(k, q, alias_sv) or k in decididos:
            continue
        cands = {}
        for t, p, por in obj:
            if grafia_cerca(k, t) and nombres.get(p) and _se_puede_unir(k, t, nombres[p]):
                cands.setdefault(p, por)
        if len(cands) != 1:
            continue
        p, por = next(iter(cands.items()))
        real = nombres[p]
        # la segunda prueba: la persona no juega en la llave con otro nombre
        otro = [x for x in todos if x != k and (x == E.norm(real) or p in q(x)
                                                 or E.norm(alias_sv.get(x) or '') == E.norm(real))]
        if not otro:
            elegidos.setdefault(p, []).append((k, real, por))
    cambio, cambios = {}, []
    for p, ks in elegidos.items():
        # y uno solo: si dos nombres del evento son grafías de la misma persona, no se elige
        if len(ks) == 1:
            k, real, por = ks[0]
            cambio[k] = real
            cambios.append((escritos[k], real, por))
    if cambio:
        filas = _en_cada_nombre(filas, lambda x: cambio.get(E.norm(x), x))
    return filas, cambios


#: lo que `por_bandera()` lee una sola vez por corrida: el padrón y las inscripciones (ver `_datos_bandera()`)
_POR_BANDERA = {}


def _datos_bandera():
    """`(padrón, firmas)` para `por_bandera()`: `{clave: (nombre, país, cuenta)}` de la Lista y `{(clave, país):
    {cuentas}}` de `datos/inscritos_hist.json` —con qué nombre y qué bandera se anotó cada cuenta—. Vacíos si no se
    pueden leer: entonces la regla no cambia nada."""
    if 'd' not in _POR_BANDERA:
        from comun.claves import clave
        try:
            from padron import seguro
            pad = {clave(d['nombre']): (d['nombre'], str(d.get('cc') or '').lower(), str(d.get('discord_id') or ''))
                   for d in seguro().values() if d.get('nombre')}
        except Exception:                                # noqa: BLE001
            pad = {}
        firmas = collections.defaultdict(set)
        try:
            with io.open(os.path.join(BASE, 'datos', 'inscritos_hist.json'), encoding='utf-8') as fh:
                for fila in (json.load(fh) or {}).get('filas') or ():
                    if len(fila) >= 5 and fila[2] and fila[3]:
                        firmas[(clave(fila[3]), str(fila[4] or '').lower())].add(str(fila[2]))
        except (OSError, ValueError):
            pass
        _POR_BANDERA['d'] = (pad, dict(firmas))
    return _POR_BANDERA['d']


def quien_por_bandera(nombre, padron, firmas):
    """El nombre de la Lista que la BANDERA escrita señala cuando el nombre es el comienzo de otro, o `None`.

    🔑 Dlx, 12/11/2026: *«arregla también lo de la bandera de Carlos y Carlosss»*. «CARLOS🇪🇨» iba a Carlos 🇲🇽 y no a
    Carlosss 🇪🇨, y «NUMBER🇻🇪» a Number 🇺🇾 y no a Number VE: el padrón compara sin bandera y tiene un solo «Carlos», así
    que la bandera sólo servía entre dos que se llaman IGUAL. Se arregló a mano en 16 eventos (`quien` y `por_servidor`).

    Cambia sólo con las TRES cosas a la vez —una sola no alcanza, regla de [[identidad-no-se-interpreta]]:
      1 · una sola bandera, y quien se llama así en la Lista es de otro país (Carlos es 🇲🇽 y la llave dice 🇪🇨);
      2 · UNA sola persona de la Lista cuyo nombre empieza con éste, de 4 letras o más, es de ese país (Carlosss 🇪🇨;
          Carlosmo es 🇪🇸). «SOL🇨🇱» no es Solar: tres letras;
      3 · su cuenta se anotó alguna vez con ESE nombre y ESA bandera, y la de quien se llama así nunca
          (`datos/inscritos_hist.json`: Carlosss se anota «carlos 🇪🇨» en la ACADEMIA, DDF, LKR y Urban; Carlos 🇲🇽,
          «carlos 🇲🇽»).
    """
    from comun.claves import clave
    bs = set(E._banderas(nombre))
    if len(bs) != 1:
        return None
    cc = ''.join(chr(ord(c) - 0x1F1E6 + 97) for c in next(iter(bs)))
    k = clave(nombre)
    if len(k) < 4 or k == 'sinnombre':
        return None
    p = padron.get(k)
    if not p or not p[1] or p[1] == cc:
        return None
    cs = [v for k2, v in padron.items() if k2 != k and k2.startswith(k) and v[1] == cc]
    if len(cs) != 1:
        return None
    ya = firmas.get((k, cc)) or set()
    if not cs[0][2] or cs[0][2] not in ya or (p[2] and p[2] in ya):
        return None
    return cs[0][0]


def _anotados_ese_dia(sv, fecha, ruta=None):
    """Las cuentas que se anotaron en el servidor `sv` el día `fecha` («28/10», hora del este, hasta las 6 AM del otro)."""
    memo = _POR_BANDERA.setdefault('anotados', {})
    if (sv, fecha, ruta) not in memo:
        out = set()
        try:
            from zoneinfo import ZoneInfo
            et = ZoneInfo('America/New_York')
            with io.open(ruta or os.path.join(BASE, 'datos', 'inscritos_hist.json'), encoding='utf-8') as fh:
                for f in (json.load(fh) or {}).get('filas') or ():
                    if len(f) >= 4 and f[1] == sv and str(f[0]).isdigit():
                        t = datetime.datetime.fromtimestamp(((int(f[0]) >> 22) + 1420070400000) / 1000.0, et)
                        if fecha in (t.strftime('%d/%m'), (t - datetime.timedelta(hours=6)).strftime('%d/%m')):
                            out.add(str(f[2]))
        except (OSError, ValueError, ImportError, KeyError):
            pass
        memo[(sv, fecha, ruta)] = out
    return memo[(sv, fecha, ruta)]


def de_dos_personas(filas, mapa=None, padron=None, anotados=None):
    """Las filas de un evento con el nombre que es de DOS personas («dante») cambiado por la que corresponde.

    🚩 Dlx, 19/12/2026: *«aquí dice Dante de Argentina, pero Dante es de México… lo anotó la cuenta de Delux, entonces es
    Delux, ¿no?»*. Los nombres y sus países los dice `akas_a_mano.json` (`por_bandera`, ver `construir_akas.con_bandera()`):
      1 · con UNA bandera, la persona de ese país («dante🇦🇷» es Delux, «Dante 🇲🇽» es Dantemx);
      2 · sin bandera, la que ese evento ya escribió con bandera, si siempre es la misma;
      3 · sin ninguna, la única de las dos cuya cuenta se anotó en ese servidor ese día (#616, DDS, 28/10: se anotó Delux y
          Dantemx no). Si se anotaron las dos o ninguna, el nombre queda como está y se pregunta: no se elige. Con `""` en el mapa
          («nexus»), sin nadie anotado es de ése.
    ⚠️ «Dante🇨🇱» no es ninguno de los dos: queda como está."""
    if mapa is None:
        import construir_akas as AK
        mapa = _POR_BANDERA.setdefault('dos', None) or AK.con_bandera()
        _POR_BANDERA['dos'] = mapa
    if not filas or not mapa:
        return filas
    from comun.claves import clave
    mapa = {clave(k): v for k, v in mapa.items()}
    vistos = collections.defaultdict(set)
    for fila in filas:
        for txt in _nombres_de_fila(fila):
            for i, p in enumerate(re.split(_SEP_PARTES, str(txt or ''))):
                if not i % 2 and clave(p) in mapa:
                    bs = {_cc_de(b) for b in E._banderas(p)}
                    vistos[clave(p)].add(next(iter(bs)) if len(bs) == 1 else ('?' if bs else ''))
    if not vistos:
        return filas
    sin = {}
    for k, ccs in vistos.items():
        if '' not in ccs:
            continue
        otros = {mapa[k].get(c) for c in ccs - {''}}
        if otros:
            sin[k] = next(iter(otros)) if len(otros) == 1 else None
            continue
        pad = _datos_bandera()[0] if padron is None else padron
        ese = _anotados_ese_dia(filas[0].get('servidor') or '', str(filas[0].get('fecha') or '')) if anotados is None else anotados
        quienes = {r for r in mapa[k].values() if (pad.get(clave(r)) or ('', '', ''))[2] in ese}
        sin[k] = next(iter(quienes)) if len(quienes) == 1 else mapa[k].get('') if not quienes else None

    def cambia(p):
        k = clave(p)
        if k not in mapa:
            return p
        bs = {_cc_de(b) for b in E._banderas(p)}
        return (mapa[k].get(next(iter(bs))) if len(bs) == 1 else None if bs else sin.get(k)) or p
    return sin_tercero_repetido(_en_cada_nombre(filas, cambia))


def sin_tercero_repetido(filas):
    """Sin la «semifinal» sin ganador que es la batalla por el 3.º entre los dos que ya perdieron las semis.

    🥉 no se k poner style (#616, DDS, 28/10): `[ delux ] [ BASTY ]` en semis y `TERCER PUESTO [ dante ] [ criz ]`. Delux
    firma «dante», así que son los dos perdedores; el lector, que no lo sabía (`escuchar._tercero_entre_semis()`), la dejó como
    una tercera semifinal y cobraron cuatro personas donde había dos. Sin ganador escrito no se sabe quién fue tercero: los dos
    cobran la semifinal, que ya es el promedio del 3.º y el 4.º."""
    semis = [f for f in filas if str(f.get('ronda') or '').lower().startswith('semi')]
    con = [f for f in semis if f.get('ganador')]
    sin = [f for f in semis if not f.get('ganador')]
    if len(con) != 2 or len(sin) != 1:
        return filas
    perd = [f['ladoB'] if E.norm(f['ganador']) == E.norm(f['ladoA']) else f['ladoA'] for f in con]
    if E._lados_del_tercero([sin[0]['ladoA'], sin[0]['ladoB']], perd)[0] != 'si':
        return filas
    return [f for f in filas if f is not sin[0]]


def por_bandera(filas, padron=None, firmas=None):
    """Las filas de un evento con «CARLOS🇪🇨» cambiado por Carlosss: ver `quien_por_bandera()`.

    ⚠️ Y EL MISMO NOMBRE SIN BANDERA, EN ESE EVENTO, TAMBIÉN: si la final dice «CARLOS» y las semis «CARLOS🇪🇨», son la
    misma persona, y cambiar sólo una partiría sus puntos en dos —el motor cuenta hasta dónde llegó cada nombre—. Sólo
    si todas las veces que el evento lo escribe con bandera señalan a la misma persona: con «CARLOS🇲🇽» también en el
    evento, el que va sin bandera puede ser cualquiera de los dos y se queda como está.
    Corre después de `otro_en_servidor()` y `otro_en_evento()`: lo que Dlx decidió a mano manda.
    """
    if not filas:
        return filas
    memo = None
    if padron is None or firmas is None:
        filas = de_dos_personas(filas)
        padron, firmas = _datos_bandera()
        memo = _POR_BANDERA.setdefault('memo', {})
    if not padron:
        return filas
    from comun.claves import clave
    a_quien = {}            # nombre tal cual -> el de la Lista
    por_k = collections.defaultdict(set)
    for fila in filas:
        for txt in _nombres_de_fila(fila):
            for i, p in enumerate(re.split(_SEP_PARTES, str(txt or ''))):
                if i % 2 or not E._banderas(p):
                    continue
                if memo is not None and p in memo:
                    q = memo[p]
                else:
                    q = quien_por_bandera(p, padron, firmas)
                    if memo is not None:
                        memo[p] = q
                if q:
                    a_quien[p] = q
                por_k[clave(p)].add(q)
    if not a_quien:
        return filas
    # el que va sin bandera sigue al que la lleva, si todos los que la llevan dicen lo mismo
    sin = {k: next(iter(v)) for k, v in por_k.items() if len(v) == 1 and None not in v}
    return _en_cada_nombre(filas, lambda p: a_quien.get(p) or (sin.get(clave(p)) if not E._banderas(p) else None) or p)


def _cc_de(bandera):
    """«🇺🇾» -> «uy»."""
    return ''.join(chr(ord(c) - 0x1F1E6 + 97) for c in bandera)


def quien_es_cada_bandera(escritos, padron=None, firmas=None):
    """`{'es': 'dos' | 'uno' | None, 'a': {país: nombre de la Lista}}` de un nombre que la llave escribe con dos
    banderas en la misma ronda (`escritos`: `{país: como está escrito}`). Ver `homonimos_de_ronda()`.

        'dos'   cada bandera señala a una persona de la Lista, y no a la misma: son dos, y cada uno cobra lo suyo
        'uno'   las dos combinaciones de nombre y bandera las firmó la misma cuenta, y sólo ésa: es uno, como siempre
        None    no se sabe: no se juntan, y se pregunta

    A quién señala una bandera, con lo que ya se usa para eso y nada nuevo: la fila de la Lista con ese nombre, si es
    de ese país, o `quien_por_bandera()` (la regla de Carlos y Carlosss, Dlx, 12/11/2026, que pide la firma en
    `inscritos_hist`). MANIJA (CH, #569): «Number 🇺🇾» es Number y «Number 🇻🇪» es Number VE → 'dos'. VALHALLA VOL1 (ACAD,
    #400): «JEIXDER 🇦🇷» y «JEIXDER🇵🇪» los anotó la misma cuenta, 1236088830604476526, cincuenta minutos antes de la llave
    → 'uno'. GG SANGRERAP 1 (FDS, #521): «Abraham 🇻🇪» es el de la Lista, pero 🇭🇳 no es de nadie → None.

    ⚠️ LA FIRMA SOLA NO ALCANZA PARA DECIR 'dos': una cuenta que anota un nombre no siempre es la de esa persona
    (Artezzy anotó «abraham 🇻🇪» en la FDS el 14/10). Para 'uno' sí, porque 'uno' es lo de siempre: no cambia nada.
    """
    if padron is None or firmas is None:
        padron, firmas = _datos_bandera()
    from comun.claves import clave
    a, firmantes = {}, {}
    for cc, nom in escritos.items():
        k = clave(nom)
        p = padron.get(k)
        a[cc] = p[0] if p and p[1] == cc else quien_por_bandera(nom, padron, firmas)
        firmantes[cc] = set(firmas.get((k, cc)) or ())
    if all(a.values()) and len({clave(v) for v in a.values()}) == len(a):
        return {'es': 'dos', 'a': a}
    if all(len(f) == 1 for f in firmantes.values()) and len(set().union(*firmantes.values())) == 1:
        return {'es': 'uno', 'a': {}}
    return {'es': None, 'a': {cc: v for cc, v in a.items() if v}}


def homonimos_de_ronda(texto, sv='', padron=None, firmas=None, formato=''):
    """👥 `{nombre normalizado: {'ronda', 'escritos', 'es', 'a'}}`: el mismo nombre en DOS BATALLAS DE LA MISMA RONDA,
    cada vez con una bandera, y no la misma. `es` y `a` los decide `quien_es_cada_bandera()`. `formato` es lo que dice
    el ANUNCIO (`formato_de()`): un draft puede decirlo sólo ahí.

    🔴 LA BANDERA SE PERDÍA ANTES DE QUE NADIE LA MIRARA (auditoría del 19/11/2026, punto 15). `resolver()` canoniza cada
    nombre contra las inscripciones del servidor, y la inscripción no trae la bandera de la llave —o trae otra—:
      · GG SANGRERAP 1 (FDS, 14/10, #521): «Abraham 🇻🇪» pierde octavos y «Abraham 🇭🇳» gana los suyos; se anotaron
        dos cuentas distintas, y salía UN «Revivido: Abraham» (2.500) mientras AbrahamH quedaba en 0;
      · MANIJA Y NUEVA ERA VOL.1 (CH, 29/09, #569): los cuartos de «Number 🇺🇾» los cobraba Number VE;
      · FAT BATTLES FECHA 6 (ACAD, 09/10, #438): «🇨🇴 ZETRYKO» pierde octavos con Andy y «ZETRYKO 🇨🇱» sale campeón, y el
        campeón salía revivido —la mitad—.
    `marcar_revividos()` ya tenía su regla de la bandera, pero le llegaban los nombres sin ella.

    ⚠️ SÓLO LADOS DE UNO, Y NUNCA EN FFA NI EN UN DRAFT: ahí el mismo nombre con otra bandera es la misma persona —Six en
    QCYO RAPEEN 12 (FFA, 08/11, #593), «six🇮🇶» suelto y «six🇦🇷» en una pareja de la misma ronda—, y las banderas de FFA
    son casi siempre de broma. Ni la doble eliminación, donde el que pierde vuelve por reglamento.
    ⚠️ Y CADA VEZ CON UNA BANDERA: «Abraham» sin bandera y «Abraham 🇭🇳» no dicen nada, y sigue la regla de la guía
    (§3.7): el mismo nombre dos veces en la misma ronda es el revivido.
    ⚠️ EL DRAFT, TAMBIÉN DEL ANUNCIO (revisión del 20/11/2026): `marcar_revividos()` ya lo sacaba del texto Y del
    formato —LA REDENCIÓN VOL.4 y GENESIS BATTLES dicen «MODALIDAD: Pandillas» sólo en el anuncio—, y esto miraba sólo
    el texto: en un evento así, `resolver()` separaba a los dos y `marcar_revividos()` no, y cada uno decidía distinto.
    """
    if not texto or sv == 'FFA' or E.DRAFT.search(texto) or E.DRAFT.search(formato or ''):
        return {}
    if padron is None or firmas is None:
        padron, firmas = _datos_bandera()
    # ⚠️ SIN LA LISTA NO SE CAMBIA NADA, como en `por_bandera()`: separar a todos por las dudas sería peor que antes
    if not padron:
        return {}
    try:
        rs = E.rondas_de(E.plano(texto))
        if E.es_doble(rs):
            return {}
    except Exception:                                    # noqa: BLE001
        return {}
    out = {}
    for ronda, bats in rs:
        if ronda == 'TERCER LUGAR':
            continue
        vistos = collections.defaultdict(dict)          # nombre -> {batalla: [(banderas, como está escrito)]}
        for i, b in enumerate(bats):
            for n in b:
                if E._miembros(n) or ',' in n:
                    continue
                nn = E.HISTORIA.sub('', n).strip()
                k = E.norm(nn)
                if k:
                    vistos[k].setdefault(i, []).append((sorted(set(E._banderas(nn))), nn))
        for k, por_b in vistos.items():
            if len(por_b) < 2 or k in out:
                continue
            todas = [x for v in por_b.values() for x in v]
            if any(len(bs) != 1 for bs, _n in todas):
                continue
            escritos = {}
            for bs, nn in todas:
                escritos.setdefault(_cc_de(bs[0]), nn)
            if len(escritos) < 2:
                continue
            out[k] = dict(quien_es_cada_bandera(escritos, padron, firmas), ronda=ronda, escritos=escritos)
    return out


def pregunta_homonimos(ev, sv, fecha, d):
    """El detalle de la pregunta de ✅ Decidir por dos con el mismo nombre que la bandera no dice quién es cada uno
    (`d`, de `homonimos_de_ronda()` con `es` None). Sale como «Algo raro al puntuar: …» (`decidir`, «Evento dudoso»).

    🔑 «Si no se puede saber, preguntar; nunca juntar en silencio» (auditoría del 19/11/2026, punto 15). La llave
    los deja separados —no hay revivido—, pero el motor junta por nombre (`motor.procesar()`, «una clave, una persona,
    dentro del evento»), así que hasta que alguien diga quién es cada uno cobran como uno solo.

    🔴 Y TIENE QUE DECIR QUÉ HACER CON CADA RESPUESTA (revisión del 20/11/2026). Sale como «Evento dudoso», con «Está
    bien así» y «Hay que revisarlo», y ninguna de las dos dice quién es cada uno ni cambia nada: contestarla no
    arreglaba el #521 —AbrahamH sigue en 0—. No hay todavía una respuesta que lo aplique sola: la decisión por evento
    (`quien` en `decisiones.json`, `decidir.quien_en_evento()`) va por el nombre SIN bandera, así que «Abraham 🇭🇳 es
    AbrahamH» se llevaría también al Abraham 🇻🇪. Hasta que exista, la pregunta dice lo que se sabe de cada bandera
    (la fila de la Lista de ese país, `d['a']`), que «Está bien así» los deja cobrando como uno —lo de hoy— y que
    para dos va «Hay que revisarlo» con quién es cada uno en 📝 NOTA, que se guarda (`decidir.COLS`) y se carga a
    mano."""
    ns = ['«%s»' % n for n in d['escritos'].values()]
    quienes = ns[0] if len(ns) == 1 else '%s y %s' % (', '.join(ns[:-1]), ns[-1])
    a = d.get('a') or {}
    sabe = ['«%s» es %s, de la Lista' % (n, a[cc]) for cc, n in d['escritos'].items() if a.get(cc)]
    return ('%s pelean en dos batallas de %s de %s (%s, %s), y la bandera no dice de qué cuenta es cada uno.%s No se '
            'leen como un revivido, pero el motor les paga como a una sola persona. Si es la misma persona, contesta '
            '«Está bien así»: siguen cobrando como uno. Si son dos, contesta «Hay que revisarlo» y escribe en 📝 NOTA '
            'quién es cada uno (un nombre de la Lista, o «nuevo»): todavía no hay una respuesta que lo cargue sola, así '
            'que se corrige a mano.' % (quienes, str(d.get('ronda') or '').lower(), ev, sv, fecha,
                                        (' ' + '; '.join(sabe) + '.') if sabe else ''))


def _con_su_nombre(res, homs):
    """Las batallas de `resolver()` con el nombre de la Lista de cada bandera, donde `homonimos_de_ronda()` dijo 'dos':
    «Number 🇻🇪» -> «Number VE» en la MANIJA. El que ya se llama como su fila de la Lista queda como lo escribió la llave."""
    from comun.claves import clave
    dos = {k: d['a'] for k, d in homs.items() if d.get('es') == 'dos'}
    if not dos:
        return res

    def f(x):
        if not x:
            return x
        nn = E.HISTORIA.sub('', x)
        bs = sorted(set(E._banderas(nn)))
        quien = (dos.get(E.norm(nn)) or {}).get(_cc_de(bs[0])) if len(bs) == 1 else None
        return quien if quien and clave(quien) != clave(nn) else x
    out = E.Resueltas(E.Batalla((r, [f(x) for x in lados], f(g), razon),
                                pasan=[f(x) for x in getattr(b, 'pasan', None) or ()])
                      for b in res for (r, lados, g, razon) in [b])
    out.cambios = getattr(res, 'cambios', ()) or ()
    return out


def _del_evento(filas):
    f0 = filas[0] if filas else {}
    return f0.get('evento') or '', f0.get('servidor') or '', f0.get('fecha') or ''


def otro_en_evento(filas, decidir=None):
    """Las filas de un evento con los nombres que EN ESE EVENTO eran otra persona, si Dlx lo dijo.

    🔑 Dlx, 13/10/2026, a los reportes de la página (*«Sí, todas»*): «Agus» de la IDS V.2 (URBF, #464) era
    AGUSTÍN51K, y el de dos eventos de FFA un Agustin 🇺🇾 que no está en la Lista; el lector se los daba a Agus 🇦🇷
    porque el nombre coincide. `otro_en_servidor()` lo arregla para un servidor entero; esto, para UN evento. La
    decisión vive en `datos/decisiones.json` (`quien`, ver `decidir.quien_en_evento()`) y la toma Dlx desde el
    Dashboard. Mismo reemplazo que `otro_en_servidor()`: por nombre sin bandera, también adentro de un equipo y en la
    nota `cobra: X`.

    🚩 Y CON BANDERA, si la decisión la trae (`'funk|🇦🇷'`, ver `decidir.quien_en_evento()`): «Funk🇦🇷+Funk🇻🇪» de la
    qcyo rapeen 17 (#681) son Provenza y Tenor. Primero la clave con bandera, después la de siempre.
    """
    if not filas:
        return filas
    if decidir is None:
        try:
            import decidir as DEC
            decidir = DEC.quien_en_evento
        except Exception:                                # noqa: BLE001
            return filas
    try:
        m = decidir(*_del_evento(filas)) or {}
    except Exception:                                    # noqa: BLE001
        return filas
    if not m:
        return filas

    def quien(p):
        b = ''.join(sorted(_BANDERA_PAR.findall(p or '')))
        k = E.norm(p)
        return m.get('%s|%s' % (k, b)) or m.get(k) or p
    return _en_cada_nombre(filas, quien)


#: una bandera: dos letras regionales (como `decidir._BANDERA`)
_BANDERA_PAR = re.compile('[\U0001F1E6-\U0001F1FF]{2}')


def ganador_forzado(filas, decidir=None):
    """Las batallas de un evento cuyo ganador corrigió Dlx, con ESE ganador aunque la llave diga otro.

    🔑 Dlx, 13/10/2026 (*«Sí, todas»*): el reporte «el ganador está mal» se corrige desde el Dashboard. La decisión
    vive en `datos/decisiones.json` (`ganador`, ver `decidir.ganadores_forzados()`). Las filas de esa batalla se
    rehacen —el ganador contra cada uno de los otros lados, como una triple— en el mismo lugar donde estaban, así el
    motor las lee en el mismo orden. Una batalla que la llave no trae no se inventa: para eso está `batallas`.
    """
    if not filas:
        return filas
    if decidir is None:
        try:
            import decidir as DEC
            decidir = DEC.ganadores_forzados
        except Exception:                                # noqa: BLE001
            return filas
    try:
        fz = decidir(*_del_evento(filas)) or []
    except Exception:                                    # noqa: BLE001
        return filas
    for b in fz:
        lados = {E.norm(x): x for x in b['lados']}
        kg = E.norm(b['ganador'])
        idx = [i for i, f in enumerate(filas) if E.norm(f.get('ronda')) == E.norm(b['ronda'])
               and E.norm(f.get('ladoA')) in lados and E.norm(f.get('ladoB')) in lados]
        if not idx or all(E.norm(filas[i].get('ganador')) == kg for i in idx):
            continue
        # el texto de cada lado como lo escribió la llave, si está; si no, el de la decisión
        txt = dict(lados)
        for i in idx:
            for c in ('ladoA', 'ladoB'):
                txt[E.norm(filas[i][c])] = filas[i][c]
        base = dict(filas[idx[0]])
        nota = '; '.join([x for x in re.split(r'\s*;\s*', str(base.get('notas') or ''))
                          if x.lower().startswith('triple')] + ['ganador: corregido por Dlx'])
        nuevas = [dict(base, ladoA=txt[kg], ladoB=txt[k], ganador=txt[kg], notas=nota) for k in lados if k != kg]
        filas = filas[:idx[0]] + nuevas + [f for i, f in enumerate(filas) if i > idx[0] and i not in idx]
    return filas


#: 🔒 los eventos que corrigió `herramientas/recalcular_t1.py --aplicar`: ver `corregido_por_recalculo()`
RECALCULADOS = os.path.join(BASE, 'datos', 'recalculados.json')


def _recalculados():
    try:
        with io.open(RECALCULADOS, encoding='utf-8') as f:
            return (json.load(f) or {}).get('eventos') or {}
    except (OSError, ValueError):
        return {}


def corregido_por_recalculo(nom, sv, fec, g, recs, ahora=None):
    """🔒 EL NÚMERO DEL EVENTO SI LO CORRIGIÓ EL RECÁLCULO Y SU LLAVE NO SE TOCÓ DESPUÉS, o `None`.

    Dlx, 12/10/2026 («1. dale»): el ciclo mira los últimos 25 mensajes de cada canal y el recálculo la historia
    entera, y no siempre leen lo mismo. PRITTY FREE CLASIFICATORIA 3 (#412, FFA) tiene la llave del 05/10 y una copia
    sin título del 06/10 con lo que faltaba —Pichula revivido, six contra Zignos—: el recálculo la corregía con la
    segunda y cada corrida del ciclo la volvía a pisar con la primera. Si la llave se edita DESPUÉS del recálculo, hay
    información nueva y el ciclo la vuelve a leer como siempre."""
    k = E.norm(nom)
    for n, r in (recs or {}).items():
        if not isinstance(r, dict) or E.norm(r.get('nombre')) != k or r.get('sv') != sv or r.get('fecha') != fec:
            continue
        try:
            t = datetime.datetime.fromisoformat(str(r.get('cuando') or '').replace('Z', '+00:00'))
        except ValueError:
            continue
        if t.tzinfo is None:
            t = t.replace(tzinfo=datetime.timezone.utc)
        ahora = ahora or datetime.datetime.now(datetime.timezone.utc)
        hq = horas_quieta(g, ahora)
        if hq is None or ahora - datetime.timedelta(hours=hq) <= t:
            return n
    return None


def _preguntar_h():
    try:
        import finales as FIN
        return FIN.PREGUNTA_H
    except Exception:                                    # noqa: BLE001
        return QUIETA_H


#: 🔒 el origen de «Dos llaves» cuando el evento YA está cargado con la de #veredictos (`traba_de_veredictos()`): no se
#: cierra sola por tener campeón (`pendientes._resuelto_ya()`), y ✅ Decidir dice que no se sumó nada nuevo
ORIGEN_TRABADA = 'llaves de Discord · ya cargado con #veredictos'
#: 🧭 la nota de las filas de una llave de cuenta nueva que entró por su anuncio (ver `procesar_entrada.rutas_raras()`)
RUTA_CUENTA_NUEVA = 'cuenta nueva, con su anuncio'
#: 🏁 una llave se le pregunta al organizador mientras está fresca: Dlx, 12/10/2026, *«al finalizar el evento, o sea
#: casi de inmediato»*. La primera corrida preguntó por una del 27/09
PREGUNTA_MAX_H = 48
#: los lados de una línea de la llave
_LADOS_RE = re.compile(r'\s*(?:🆚|\bvs\.?(?=\s|$)|<a?:VSF?:\d+>)\s*', re.I)
#: un lado que ya dice que es un equipo
_SEP_EQUIPO = re.compile(r'[+&,/]|\s(?:y|and|x)\s', re.I)


def _palabras(lado):
    """Las palabras de un lado, sin banderas, emojis, etiqueta ni el nombre del equipo entre paréntesis."""
    x = E.ETIQUETA_CRUCE.sub('', lado)
    x = re.sub(r'<a?:\w+:\d+>|:[A-Za-z_]+:|[\U0001F1E6-\U0001F1FF]|\([^)]*\)', ' ', x)
    return [w for w in (E.norm(w) for w in re.split(r'[\s\[\]|•▪️●]+', x)) if w]


def junta_sin_mas(textos):
    """👥 True si la llave junta en un lado, sin «+», a dos o más que en otra línea jugaron sueltos.

    Fecha Rempalago Vol. 64 (FFA, 11/10/2026): cuartos de a tres y de a cuatro donde PASAN DOS, que en semis se juntan
    como «[makmah 🇻🇪 Liam]» y «[Guess Bna 6]», y en la final se suma gente nueva. DENME MODERADOR LPM (URBF, 27/09):
    «Prosu velatz player erian 7 🆚 Nc jupiter Agustín Cinexfilo MCO». El lector no puede saber quién pasó, y
    preguntar «¿quién ganó?» con un solo ganador es la pregunta equivocada: a esa llave no se le pregunta nada."""
    lados = []
    for t in textos or ():
        for l in str(t or '').splitlines():
            partes = _LADOS_RE.split(l)
            if len(partes) >= 2:
                lados += [(x, _palabras(x)) for x in partes]
    sueltos = {' '.join(ws) for x, ws in lados if 1 <= len(ws) <= 2 and not _SEP_EQUIPO.search(x)}
    for x, ws in lados:
        if len(ws) < 2 or _SEP_EQUIPO.search(x):
            continue
        todo, i, n = ' '.join(ws), 0, 0
        while i < len(ws):
            par = ' '.join(ws[i:i + 2])
            if i + 1 < len(ws) and par != todo and par in sueltos:
                n, i = n + 1, i + 2
            elif ws[i] in sueltos and ws[i] != todo:
                n, i = n + 1, i + 1
            else:
                i += 1
        if n >= 2:
            return True
    return False


def marcar_releer(g, nom, sv, fec, releer, ahora=None):
    """🔁 Anota la llave de `g` para releerla (`escuchar.RELEER`) y dice si YA se releyó lo suficiente para preguntar.

    Dlx, 16/10/2026: *«creo que la solución es hacer que chequee las llaves en las próximas 3 corridas, y si no
    consigue pues lo pasa acá o le pregunta al organizador mencionándolo»*. La primera vez que una llave queda sin
    campeón, sin subcampeón o con batallas sin ganador, se anota con `vistas` 0; cada corrida que sigue incompleta
    suma una, y `escuchar.barrer()` la vuelve a pedir a Discord aunque ya no esté entre los últimos mensajes. Con
    `RELEER_VECES` relecturas sin resolverse, ahí se le pregunta al organizador (`bot/finales.py`). Lo que se resuelve
    deja de estar incompleto y sale de la cola al guardarla (`guardar_releer()`). Devuelve si ya se puede preguntar."""
    h = g['llaves'][-1] if g.get('llaves') else {}
    k = str(h.get('msg_id') or '')
    if not k.isdigit():
        return True
    x = releer.get(k)
    if x is None:
        x = releer[k] = {'canal': str(h.get('canal_id') or ''), 'evento': nom, 'sv': sv, 'fecha': fec, 'vistas': 0,
                         'desde': (ahora or datetime.datetime.now(datetime.timezone.utc)).isoformat(timespec='seconds')}
    # 🗑️ Y SU PRIMERA RONDA, y la publicación borrada que ya tenía (20/11/2026): si el organizador la borra y la vuelve
    # a publicar, la nueva se reconoce por sus parejas y conserva la fecha (`publicaciones_conocidas()`). Una entrada de
    # antes, o la que anotó R24 (`decidir.releer_por_r24()`), la gana en la corrida siguiente
    r, p = _primera_ronda(h)
    if r and p and not x.get('pares'):
        x['ronda'], x['pares'] = r, sorted(sorted(q) for q in p)
    if (g.get('_borrada') or {}).get('links') and not x.get('antes'):
        x['antes'] = list(g['_borrada']['links'])
    x['_hoy'] = True
    return int(x.get('vistas') or 0) >= E.RELEER_VECES


def guardar_releer(releer, aplicar=True):
    """La cola de `escuchar.RELEER` para la corrida siguiente: sólo las que esta corrida vio incompletas, con una
    relectura más. Las que se resolvieron —o se cargaron completas— salen solas. ⏳ La que espera a su organizador
    (`escuchar.en_espera()`) se queda hasta su fecha, la vea esta corrida como incompleta o no."""
    out = {}
    for k, v in (releer or {}).items():
        if not v.get('_hoy'):
            if E.en_espera(v):
                out[k] = v
            continue
        v = {kk: vv for kk, vv in v.items() if kk != '_hoy'}
        v['vistas'] = int(v.get('vistas') or 0) + 1
        out[k] = v
    if aplicar:
        with io.open(E.RELEER, 'w', encoding='utf-8', newline='\n') as f:
            json.dump({'_leeme': 'Las llaves incompletas (sin campeón, sin subcampeón o con batallas sin ganador) que '
                                 'el ciclo vuelve a pedir a Discord en las corridas siguientes, aunque ya no estén entre '
                                 'los últimos mensajes de su canal; recién después de 3 relecturas se le pregunta al '
                                 'organizador. Lo escribe bot/llaves_a_entrada.py (marcar_releer) y lo lee '
                                 'bot/escuchar.py (a_releer). Dlx, 16/10/2026. Con su primera ronda (pares) y la '
                                 'publicación borrada que ya tenía (antes): si se borra y se vuelve a publicar, la '
                                 'nueva conserva la fecha (llaves_a_entrada.fecha_de_la_borrada).',
                       'llaves': out}, f, ensure_ascii=False, indent=1, sort_keys=True)
            f.write('\n')
    return out


def _prueba_releer():
    g = {'llaves': [{'msg_id': '500', 'canal_id': '9'}]}
    rl = {}
    vistos = []
    for _ in range(4):
        vistos.append(marcar_releer(g, 'X', 'FFA', '12/10', rl))
        rl = guardar_releer(rl, aplicar=False)
    sale = guardar_releer({'7': {'canal': '9', 'vistas': 1}}, aplicar=False)
    # ⏳ la que espera hasta una fecha se queda aunque no se la vea incompleta, y se relee aunque ya pasó las 3; vencida, sale
    esp, ido = ({'canal': '9', 'vistas': 5, 'hasta': h} for h in ('2999-01-01T00:00:00Z', '2020-01-01T00:00:00Z'))
    espera = guardar_releer({'7': esp, '8': ido}, aplicar=False)
    return (vistos == [False, False, False, True] and rl['500']['vistas'] == 4 and sale == {}
            and espera == {'7': esp} and E.a_releer('9', [{'id': '900'}], {'7': esp, '8': ido}) == ['7']
            and E.a_releer('9', [{'id': '900'}], {'500': {'canal': '9', 'vistas': 1}}) == ['500']
            and E.a_releer('9', [{'id': '400'}], {'500': {'canal': '9', 'vistas': 1}}) == []
            and E.a_releer('9', [{'id': '900'}], {'500': {'canal': '9', 'vistas': 3}}) == [])


def para_organizador(g, nom, sv, fec, ds, ahora=None):
    """🏁 Lo que se le pregunta a quien publicó la llave (`bot/finales.py`), o `None`: las batallas sin ganador de dos
    a cinco lados —no las de «pasan 2», que no tienen UN ganador—, la final primero. Ver el docstring de `finales`.

    ⚠️ NUNCA a una llave que junta gente sin «+» (`junta_sin_mas()`), ni a una de hace más de `PREGUNTA_MAX_H`: el
    12/10/2026 la primera corrida preguntó por DENME MODERADOR LPM, una llave de broma del 27/09 que el lector retenía
    bien, y con la respuesta entró al ranking."""
    h = g['llaves'][-1] if g.get('llaves') else {}
    qs = [d for d in ds if len(d) >= 5 and 2 <= len(d[4]) <= 5 and not str(d[3]).startswith('pasan')]
    if not qs or not h.get('autor_id') or h.get('vidas'):
        return None
    if junta_sin_mas([x.get('texto') for x in g.get('llaves') or []]):
        return None
    ult = max([str(x.get('cuando') or '') for x in g.get('llaves') or []] or [''])
    try:
        import datetime as _dt
        t = _dt.datetime.fromisoformat(ult.replace('Z', '+00:00'))
        if ((ahora or _dt.datetime.now(_dt.timezone.utc)) - t).total_seconds() > PREGUNTA_MAX_H * 3600:
            return None
    except ValueError:
        return None

    def orden(d):
        r = str(d[1] or '').upper()
        r = E.ALIAS.get(r, r)
        return -(E.ORDEN.index(r) if r in E.ORDEN else -1)
    qs.sort(key=orden)
    return {'llave': str(h.get('msg_id') or ''), 'canal': str(h.get('canal_id') or ''), 'autor': str(h.get('autor_id')),
            'evento': nom, 'sv': sv, 'fecha': fec, 'cuando': h.get('cuando') or '',
            'preguntas': [{'ronda': d[1], 'lados': list(d[4])} for d in qs]}


#: «Ganado # 19🇲🇦 vs CHOP🇭🇳»: el lado que la línea marca como ganador. Ver `ganador_marcado()`
_GANADO = re.compile(r'(?:ganad[oa]|ganador(?:a)?|gan[oó])\s*[#:]\s*(.+?)\s*(?:🆚|\bvs\.?(?:\s|$)|<a?:VSF?:\d+>)', re.I)


#: 🏆 el otro finalista que nadie dijo (un «Bracket incompleto» al que Dlx le eligió el campeón): no cobra ni es duelo, y
#: tampoco es un nombre desconocido. Va como «Sin integrantes», el mismo trato que un equipo que nadie sabe quiénes son
OTRO_FINALISTA = 'el otro finalista'


def sin_campeon_contestado(limpias, cd):
    """🏆 `(filas, campeón de la llave o None)`: si Dlx contestó «sin campeón» (R24) y la llave AHORA dice un campeón, manda
    lo contestado. La final queda sin ganador y con la nota de R24 —los dos finalistas cobran el promedio de 1.º y 2.º,
    como hoy— y se devuelve el campeón que dice la llave, para avisarlo.

    🔴 FAT BATTLES PALOOZA EDICIÓN HALOWEEN (#617, ACAD, 31/10/2026), al juntar la rama de los lectores con main (01/12):
    la rama lee la corona al pie («# 👑 MILO 🇲🇽») como CAMPEÓN, y la llave pasaba a tener campeón. Como `con_campeon()`
    sólo corre si la llave no lo tiene, el «sin campeón» que Dlx contestó en ✅ Decidir (12/11) dejaba de aplicarse y
    Milo salía campeón solo: +1.250 a Milo y −1.250 a Panchok. Un cambio de campeón no entra sin que Dlx lo diga: con
    «Ganó MILO 🇲🇽» la decisión cambia y esto ya no corre.

    ⚠️ Sólo si la final de la llave es la MISMA que Dlx vio (los mismos dos lados, `decidir.clave_lado()`) y es una
    sola: si la llave cambió, es otra pregunta y sigue el camino de siempre (`con_campeon()`)."""
    import decidir as DEC
    if not cd or not cd.get('promedio') or cd.get('ganador') != DEC.CAMPEON_PROMEDIO:
        return limpias, None
    # 🤖 el «sin campeón» que puso el ciclo a los 28 días (R24) es «nadie lo dijo»; si la llave lo dice, ya no es cierto. Las
    # #732, #745 y #801 (WOF) decían «Ganador PANCHOK 🏆» y «Primero: 1200» desde el principio, y el lector no lo sabía leer
    # (19/12/2026). El de una persona sigue mandando
    if cd.get('solo'):
        return limpias, None
    k = DEC.clave_lado
    quiero = [{k(x) for x in lados} for lados in cd.get('batallas') or []]
    fin = [i for i, f in enumerate(limpias)
           if str(f.get('ronda') or '').strip().lower() == 'final' and str(f.get('ganador') or '').strip()]
    if len(fin) != 1:
        return limpias, None
    f = limpias[fin[0]]
    if {k(f.get('ladoA')), k(f.get('ladoB'))} not in quiero:
        return limpias, None
    g = str(f.get('ganador')).strip()
    n0 = str(f.get('notas') or '').strip()
    out = list(limpias)
    # ⚠️ la MISMA nota que pone `con_campeon()` para R24, letra por letra: es lo que ya está cargado, y una nota
    # distinta haría ver la llave como cambiada después de pagarla
    out[fin[0]] = dict(f, ganador='', notas=(n0 + '; ' if n0 else '') + (
        '%s: ✅ Decidir (los dos finalistas cobran el promedio de 1.º y 2.º)' % SIN_CAMPEON_NOTA))
    return out, g


def con_campeon(limpias, d_grupo, cd, base):
    """🏆 `(filas, d_grupo, calza)` con el CAMPEÓN QUE DLX ELIGIÓ en un «Bracket incompleto» (`decidir.campeon_decidido()`).

    🔑 Dlx, 13/10/2026: *«¿cómo digo quién ganó ahí si no me deja seleccionar al ganador? mejorá ese aspecto»*. La
    pregunta ofrecía «No cuenta» y «La completo en Discord»; ahora también «Ganó X» por cada lado de la ÚLTIMA ronda que
    la llave trae. Lo más simple que paga bien, y nada inventado —lo mismo que dice la pregunta (`decidir.como_cobra()`)—:

      · la batalla de esa ronda donde está X la ganó X: los otros cobran esa ronda y es duelo;
      · las demás batallas de esa ronda sin ganador, «nadie siguió»: cada uno cobra esa ronda, sin duelo;
      · si esa ronda es la FINAL, ya está: X campeón y el otro, subcampeón;
      · si es la SEMIFINAL, se agrega la final: X contra el que ganó la otra semi, si la llave lo dice y es uno solo
        (ése cobra subcampeón); si no, contra `OTRO_FINALISTA`, que no cobra —nadie sabe quién fue—;
      · si es ANTES (cuartos, octavos…), los que ganaron OTRA batalla de esa ronda cobran esa ronda (`cobra:`), como los
        que la perdieron —no se sabe hasta dónde siguieron—, y la final es contra `OTRO_FINALISTA`. 🔴 Antes no: el motor
        paga al que pierde, así que CID y EVA, que ganaron su cuartos, cobraban 0 y DAN y FER, que perdieron, cuartos
        (la revisión del 14/10/2026).

    `cd`: `{'ganador', 'ronda', 'batallas': [[lados]]}`. `base`: evento, servidor, fecha y participantes de las filas.
    Los lados se comparan CON BANDERA cuando la traen (`decidir.mismo_lado()`): «Volk 🇲🇽» no es «volk 🇨🇴».

    `calza` es `False` si la decisión ya no es de esta llave —X no está en esas batallas, o la llave ya trae una ronda
    POSTERIOR a la de la decisión (creció: «ganó ANA» en semis y ahora hay «final: ANA vs CID»)—: no se toca nada y la
    pregunta vuelve a abrirse (`pendientes.reabrir_varios()`), porque la cola no la repite y el evento quedaba sin
    contar y sin preguntar."""
    import decidir as DEC
    k, igual = DEC.clave_lado, DEC.mismo_lado
    # 🏆 R24: sin campeón. La final tal como la trae la llave, sin ganador y con la nota que el motor lee: los dos
    # finalistas cobran el promedio de 1.º y 2.º. Si la llave ya no tiene esa final sin ganador, la pregunta vuelve
    # 🥈 R26: sin final. Las semis sin ganador, tal cual y con `cobra:` para los dos lados; la que tiene ganador, `cobra:`
    # para él también (llegó a una final que no se sabe). Todos cobran la semifinal; la final no la cobra nadie
    if cd.get('sin_final'):
        quiero = [{k(x) for x in lados} for lados in cd.get('batallas') or []]
        usadas = [d for d in d_grupo if len(d) >= 5 and DEC.ronda_canon(d[1]) == 'semifinal' and {k(x) for x in d[4]} in quiero]
        rs = ([DEC.ronda_canon(d[1]) for d in d_grupo if len(d) >= 5] + [DEC.ronda_canon(f.get('ronda')) for f in limpias])
        if not usadas or 'final' in rs:
            return limpias, d_grupo, False
        nota = '%s: ✅ Decidir (la llave llega sólo a las semis)' % SIN_FINAL_NOTA
        filas = []
        for f in limpias:
            g = str(f.get('ganador') or '').strip()
            if DEC.ronda_canon(f.get('ronda')) == 'semifinal' and g:
                n0 = str(f.get('notas') or '').strip()
                f = dict(f, notas=(n0 + '; ' if n0 else '') + 'cobra: %s; %s' % (g, nota))
            filas.append(f)
        for d in usadas:
            lados = [DEC.lado_limpio(x) for x in d[4]]
            for o in lados[1:]:
                filas.append(dict(base, ronda='semifinales', ladoA=lados[0], ladoB=o, ganador='',
                                  notas='; '.join('cobra: %s' % x for x in lados) + '; ' + nota))
        return filas, [d for d in d_grupo if d not in usadas], True
    if cd.get('promedio'):
        quiero = [{k(x) for x in lados} for lados in cd.get('batallas') or []]
        usadas = [d for d in d_grupo if len(d) >= 5 and DEC.ronda_canon(d[1]) == 'final' and {k(x) for x in d[4]} in quiero]
        if len(usadas) != 1 or len(usadas[0][4]) != 2:
            return limpias, d_grupo, False
        a, c = [DEC.lado_limpio(x) for x in usadas[0][4]]
        return (list(limpias) + [dict(base, ronda='final', ladoA=a, ladoB=c, ganador='',
                                      notas='%s: ✅ Decidir (los dos finalistas cobran el promedio de 1.º y 2.º)'
                                      % SIN_CAMPEON_NOTA)],
                [d for d in d_grupo if d not in usadas], True)
    x_dec = cd.get('ganador')
    ronda = DEC.ronda_canon(cd.get('ronda'))
    orden = DEC.ORDEN_RONDAS
    # ⚠️ la llave creció: trae una ronda DESPUÉS de la que Dlx contestó. La decisión era de otra llave
    rs = ([DEC.ronda_canon(d[1]) for d in d_grupo if len(d) >= 5]
          + [DEC.ronda_canon(f.get('ronda')) for f in limpias])
    if ronda in orden and any(r in orden and orden.index(r) > orden.index(ronda) for r in rs):
        return limpias, d_grupo, False
    quiero = [{k(x) for x in lados} for lados in cd.get('batallas') or []]
    usadas = [d for d in d_grupo if len(d) >= 5 and {k(x) for x in d[4]} in quiero]
    en_ronda = [f for f in limpias if DEC.ronda_canon(f.get('ronda')) == ronda]
    # 🔑 QUIÉN ES X EN ESTA RONDA: el lado con su MISMA bandera; si no hay, el único que calza sin ella. Si calzan
    # varios («Volk» frente a «Volk 🇲🇽» y «volk 🇨🇴»), no se adivina: no se aplica y la pregunta vuelve (la tercera
    # revisión, 14/10/2026: con «Ganó Volk» frente a «volk 🇨🇴», X calzaba con los dos lados y salía «Volk le ganó a Bea»)
    lados_r, vistos = [], set()
    for y in [y for d in usadas for y in d[4]] + [f.get(c) for f in en_ronda for c in ('ladoA', 'ladoB')]:
        if y and (k(y), DEC.banderas_de(y)) not in vistos:
            vistos.add((k(y), DEC.banderas_de(y)))
            lados_r.append(y)
    exactos = [y for y in lados_r if k(y) == k(x_dec) and DEC.banderas_de(y) == DEC.banderas_de(x_dec)]
    sueltos = [y for y in lados_r if igual(y, x_dec)]
    el_x = exactos[0] if len(exactos) == 1 else (sueltos[0] if not exactos and len(sueltos) == 1 else None)
    if not k(x_dec) or el_x is None:
        return limpias, d_grupo, False

    def es_x(y):
        return bool(y) and k(y) == k(el_x) and DEC.banderas_de(y) == DEC.banderas_de(el_x)
    en_x = [d for d in usadas if any(es_x(y) for y in d[4])]
    ya_gano = [f for f in en_ronda if es_x(f.get('ganador'))]
    if not (en_x or ya_gano):
        return limpias, d_grupo, False
    filas = list(limpias)

    def fila(r, a, c, g, nota):
        return dict(base, ronda=r, ladoA=a, ladoB=c, ganador=g, notas=nota)
    # los lados como los escribe la llave, sin el rótulo de ronda que se les pegó («⚔️ Semifinales: SNOW»)
    lim = DEC.lado_limpio
    txt_x = lim(el_x)
    nota_x = 'campeón: ✅ Decidir (Dlx eligió a %s)' % txt_x
    for d in en_x:
        for o in [lim(y) for y in d[4] if not es_x(y)]:
            filas.append(fila(ronda, txt_x, o, txt_x,
                              ('triple (%d bandas); ' % len(d[4]) if len(d[4]) > 2 else '') + nota_x))
    for d in usadas:
        if d in en_x:
            continue
        lados = [lim(x) for x in d[4]]
        for o in lados[1:]:
            filas.append(fila(ronda, lados[0], o, '', '; '.join('cobra: %s' % x for x in lados)
                              + '; nadie siguió: ✅ Decidir (Dlx eligió al campeón)'))
    if ronda != 'final':
        # los que ganaron OTRA batalla de esa ronda, según la llave
        otros_g = collections.OrderedDict()
        for f in en_ronda:
            g = str(f.get('ganador') or '').strip()
            if g and not es_x(g) and not any(es_x(c) for c in (f.get('ladoA'), f.get('ladoB'))):
                otros_g.setdefault((k(g), DEC.banderas_de(g)), g)
        if ronda == 'semifinal' and len(otros_g) == 1:
            w = next(iter(otros_g.values()))
            filas.append(fila('final', txt_x, w, txt_x,
                              'final: ✅ Decidir (Dlx eligió a %s; el otro finalista lo dice la llave)' % txt_x))
        else:
            # 🔑 ganaron su batalla y no se sabe hasta dónde siguieron: cobran esa ronda, como los que la perdieron
            for g in otros_g.values():
                i = next((i for i, f in enumerate(filas) if DEC.ronda_canon(f.get('ronda')) == ronda
                          and str(f.get('ganador') or '').strip() == g), None)
                if i is not None:
                    n0 = str(filas[i].get('notas') or '').strip()
                    filas[i] = dict(filas[i], notas=(n0 + '; ' if n0 else '') + 'cobra: %s; ganó y no se sabe hasta '
                                    'dónde siguió: ✅ Decidir (Dlx eligió al campeón)' % g)
            filas.append(fila('final', txt_x, OTRO_FINALISTA, txt_x,
                              'Sin integrantes: %s; final: ✅ Decidir (Dlx eligió a %s; el otro finalista no se sabe '
                              'y no cobra)' % (OTRO_FINALISTA, txt_x)))
    return filas, [d for d in d_grupo if d not in usadas], True


def ultima_ronda_de(limpias, d_grupo):
    """🏆 Las batallas de la ÚLTIMA ronda de una llave sin campeón, para la pregunta «Bracket incompleto»: las que no
    tienen ganador como «ronda: A vs B», y las que sí como «ronda: A vs B · pasó A» (así Dlx también puede elegir al
    campeón cuando su batalla de esa ronda sí estaba escrita). Primero ésas, después las demás sin ganador."""
    import decidir as DEC
    orden = DEC.ORDEN_RONDAS
    rs = ([DEC.ronda_canon(d[1]) for d in d_grupo if len(d) >= 5]
          + [DEC.ronda_canon(f.get('ronda')) for f in limpias])
    rs = [r for r in rs if r in orden]
    if not rs:
        return ['%s: %s' % (d[1].lower(), d[2]) for d in d_grupo]
    ult = max(rs, key=orden.index)
    primero = ['%s: %s' % (d[1].lower(), d[2]) for d in d_grupo if len(d) >= 5 and DEC.ronda_canon(d[1]) == ult]
    por_g = collections.OrderedDict()
    for f in limpias:
        g = str(f.get('ganador') or '').strip()
        if g and DEC.ronda_canon(f.get('ronda')) == ult:
            x = por_g.setdefault(DEC.clave_lado(g), [g, str(f.get('ronda') or ult).lower(), [g]])
            for c in (f.get('ladoA'), f.get('ladoB')):
                if c and DEC.clave_lado(c) not in {DEC.clave_lado(y) for y in x[2]}:
                    x[2].append(c)
    primero += ['%s: %s · pasó %s' % (r, ' vs '.join(ls), g) for g, r, ls in por_g.values()]
    return primero + ['%s: %s' % (d[1].lower(), d[2]) for d in d_grupo
                      if not (len(d) >= 5 and DEC.ronda_canon(d[1]) == ult)]


def ganador_marcado(textos, lados):
    """El lado de `lados` que una línea de la llave marca como ganador («Ganado # 19 vs CHOP»), o `None`. Sólo si es
    uno y coincide exacto con un lado (sin banderas): una marca que no se entiende no elige a nadie."""
    ks = {E.norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', x)): x for x in lados}
    hallados = set()
    for t in textos or ():
        for l in str(t or '').splitlines():
            m = _GANADO.search(l)
            if m:
                k = E.norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', m.group(1)))
                if k in ks:
                    hallados.add(ks[k])
    return next(iter(hallados)) if len(hallados) == 1 else None


def marcar_paga(filas):
    """`paga: N` en las filas de la ronda que la escala no paga, si Dlx dijo cuánto (`decidir.paga_ronda()`)."""
    if not filas:
        return filas
    f0 = filas[0]
    try:
        import decidir as DEC
        plan = DEC.paga_ronda(f0.get('evento') or '', f0.get('servidor') or '', f0.get('fecha') or '')
    except Exception:                                    # noqa: BLE001
        plan = {}
    for f in filas if plan else ():
        v = plan.get(E.norm(f.get('ronda')))
        if v and 'paga:' not in str(f.get('notas') or ''):
            _con_nota(f, 'paga: %d' % v)
    return filas


def marcar_cobra(filas, decidir=None):
    """La ronda que alguien GANÓ y después no siguió, si Dlx dijo que la cobra: `cobra: <nombre>` en esa batalla.

    🔑 Dlx, 02/10/2026 (Geoka en la DOS GENERACIONES VOL 2: ganó su octavo y en cuartos peleó Zignos en su lugar):
    *«3. B»*, cobra el octavo. La decisión vive en `datos/decisiones.json` (`cobra`, ver `decidir.cobra_ronda()`);
    `sheet/motor.py` lee la nota y le paga la ronda como a quien la perdió. ⚠️ Sólo por decisión: ver por qué en
    `cobra_ronda()`.
    """
    if not filas:
        return filas
    f0 = filas[0]
    ev, sv, fe = f0.get('evento') or '', f0.get('servidor') or '', f0.get('fecha') or ''
    if decidir is None:
        try:
            import decidir as DEC
            decidir = DEC.cobra_ronda
        except Exception:                                # noqa: BLE001
            return filas
    try:
        plan = decidir(ev, sv, fe) or {}
    except Exception:                                    # noqa: BLE001
        plan = {}
    for nombre, ronda in plan.items():
        k = E.norm(E.HISTORIA.sub('', nombre))
        for f in filas:
            if E.norm(f.get('ronda')) != E.norm(ronda):
                continue
            g = f.get('ganador') or ''
            if k and E.norm(E.HISTORIA.sub('', g)) == k:
                _con_nota(f, 'cobra: %s' % g.strip())
    return filas


def pokemon_decidido(filas, decidir=None):
    """🎮 Los refuerzos —«pokémon»— de una ronda, si Dlx los dijo: `Pokemon: X` en cada fila de esa ronda.

    🔑 Dlx, 01/12/2026, por la final de KISS OF SHINIGAMI (#633): *«son Pokémon: eliges a tu Pokémon, a cualquier
    usuario, para batallar contigo»*. No cobran ni dividen (`motor`), y la batalla no va a `1v1` (`equipos.es_duelo()`).
    La decisión vive en `datos/decisiones.json` (`pokemon`, ver `decidir.pokemones_decididos()`), que dice por qué es
    una decisión y no una regla.
    """
    if not filas:
        return filas
    if decidir is None:
        try:
            import decidir as DEC
            decidir = DEC.pokemones_decididos
        except Exception:                                # noqa: BLE001
            return filas
    try:
        plan = decidir(*_del_evento(filas)) or {}
    except Exception:                                    # noqa: BLE001
        plan = {}
    if not plan:
        return filas
    import decidir as DEC
    for f in filas:
        for x in plan.get(DEC.ronda_canon(f.get('ronda'))) or ():
            _con_nota(f, 'Pokemon: %s' % x)
    return filas


def _con_nota(f, nota):
    """Agrega `nota` a la fila si no la tiene ya."""
    if nota.lower() not in (f.get('notas') or '').lower():
        f['notas'] = ('%s; %s' % (f['notas'], nota)) if f.get('notas') else nota


def _pokemones(f):
    """Las claves de los que la fila marca como pokemon."""
    return {E.norm(x) for x in re.findall(r'pokemon\s*:\s*([^;|]+)',
                                          f.get('notas') or '', re.I)}


def marcar_pokemones(filas, textos=()):
    """Anota `Pokemon: nombre` en las filas de la ronda donde no peleó.

    🔴 EL POKEMON APARECE EN LA LLAVE Y NO PELEÓ. Guía de formatos, Parte 2
    (§9.7, §10.2 a §10.4): se marca `(P)` o con la palabra *pokemon*, y
    esa aparición no paga, no da puesto —*«si le ponés campeón le estás
    regalando un 🥇»*— y no entra al divisor del equipo. Lo que ganó
    antes lo conserva entero: *«el pokemon no significa revivido»*.

    ⚠️ LA MARCA SE LEE EN EL TEXTO CRUDO, NO EN LAS FILAS. El paréntesis se
    pierde antes de llegar acá: `equipos.integrantes()` borra todo lo que
    está entre paréntesis —porque `A(B+C)` es a quién le ganó A— y el
    canonizador del lector compara sin él. Es lo mismo que ya hacen el
    walk-in y el revivido.
    """
    def _ronda(r):
        r = (r or '').upper()
        return E.ALIAS.get(r, r)

    marcados = set()                     # (ronda, clave)
    for t in textos:
        for ronda, bats in E.rondas_de(t):
            for b in bats:
                for lado in b:
                    for parte in re.split(r'[+,&]', lado):
                        if E.POKEMON.search(parte):
                            k = E.norm(E.POKEMON.sub('', parte))
                            if k:
                                marcados.add((_ronda(ronda), k))
    if not marcados:
        return filas
    for f in filas:
        r = _ronda(f.get('ronda'))
        for lado in (f.get('ladoA'), f.get('ladoB')):
            for parte in re.split(r'[+,&]', E.HISTORIA.sub('', lado or '')):
                limpio = E.POKEMON.sub('', parte).strip()
                if (r, E.norm(limpio)) in marcados:
                    _con_nota(f, 'Pokemon: %s' % limpio)
    return filas


def invitados_de(textos=()):
    """Las claves de los invitados de honor que la llave declara.

    ⚠️ Guía, Parte 2 (§9.2): el invitado de honor cobra el 100 % aunque
    entre en una ronda avanzada — no es un walk-in. Se reconoce al lado
    del nombre (`Konan (invitado)`) o en una línea propia
    (`INVITADO DE HONOR: Konan`).
    """
    out = set()
    for t in textos:
        for l in E.plano(t or '').splitlines():
            if not E.INVITADO.search(l):
                continue
            partes = []
            ns = E.nombres_de_linea(l)
            if ns:
                partes = [x for lado in ns for x in re.split(r'[+,&]', lado)
                          if E.INVITADO.search(x)]
            elif ':' in l:
                partes = re.split(r'[,+/]|\s+y\s+', l.split(':', 1)[1])
            for x in partes:
                x = re.sub(r'(?i)\bde\s+honor\b', '', E.INVITADO.sub('', x))
                k = E.norm(x)
                if k:
                    out.add(k)
    return out


#: la fase previa que, sin batallas, es un cypher disfrazado (guía §12)
FASE_PREVIA = ('FILTROS', 'CLASIFICATORIAS', 'PRELIMINARES')
#: `FASE CYPHER`, `[ CYPHER ]`: un encabezado, no el nombre del evento
CYPHER = re.compile(r'^\W*(?:(?:fase|ronda)\s+(?:de\s+)?)?c[iy]pher\W*$'
                    r'|(?:fase|ronda)\s+(?:de\s+)?c[iy]pher', re.I)
#: `rumbo al Interserver`: el Interserver tiene su propio sistema (§11.2)
INTERSERVER = re.compile(r'inter\s*-?\s*server|camino\s+a\s+la\s+hermandad',
                         re.I)

# ── las llaves de broma ────────────────────────────────────────────────
# 🔑 Dlx, 28/09/2026, a «¿una llave de alguien que nunca publicó una, y sin
# anuncio que la respalde, espera en ✅ Decidir antes de cargarse?»: *«A · sí»*.
# El caso fue «DENME MODERADOR LPM» (URBF, 27/09): la final «(pichula) 🆚
# (mi mamá)», campeón «MAMÁ ERIAN», en el canal de llaves de verdad. El lector
# no mira quién publica, así que una llave de broma terminada se cargaba igual
# que una real.
#
# ⚠️ LAS DOS COSAS A LA VEZ, y es lo que la hace barata: medido sobre las 21
# llaves de la T1 (11 autores), pedir sólo «autor nuevo» retenía llaves
# reales —un organizador nuevo con su anuncio— y pedir sólo «sin anuncio»
# también —hay llaves que se anuncian con otro nombre—. Juntas no retienen
# ninguna real y atrapan las dos de broma.
#
# ⚠️ Y SE SUELTA SOLA: «Sí cuenta» en ✅ Decidir la carga y suma a su autor a
# los conocidos (`AUTORES`); si el anuncio aparece después, la corrida
# siguiente ya no la retiene y `pendientes.barrer()` cierra la pregunta.
#
#: desde cuándo se revisa: lo publicado antes ya se cargó (o no) sin esto
BROMA_DESDE = '2026-09-29T04:00:00'
#: las huellas de quien ya publicó una llave que se cargó. Sólo la huella, no
#: la cuenta: va al repo público y para esto alcanza con reconocerla.
AUTORES = os.path.join(BASE, 'datos', 'autores_llaves.json')
#: 🔑 R5 (Dlx, 13/10/2026, «Sí»): QUIEN TIENE ROL DE ORGANIZADOR, STAFF O HOST EN ESE SERVIDOR NO PUBLICA UNA LLAVE «DE
#: BROMA». Medido ese día sobre las cinco retenidas que esperaban en ✅ Decidir: tres eran de organizadores de su propio
#: servidor —gocho444 en FFA, ivandevil en la ACADEMIA, soy_rubick en Snake Rap— y ninguna era broma (dos ya estaban
#: cargadas con otro nombre). ⚠️ EN ESE SERVIDOR: walker2706 es jurado de FFA y publicó en DDF; eso no lo respalda. Y el
#: jurado no cuenta: juzga, no arma llaves. Los roles los junta `herramientas/servidores_de.py`.
#: ⚠️ Y EL SOCIO (14/10/2026): el dueño de la ACADEMIA es socio sin rol de organizador, y anota y publica por su servidor.
#: También frena a R2 en ✅ Decidir (`decidir.dos_nombres()`): el que anota a otros no es «otro nombre suyo».
ROLES_RESPALDAN = ('organizador', 'staff', 'host', 'socio')
ROLES_DISCORD = os.path.join(BASE, 'datos', 'roles_discord.json')
_ROLES = []


def con_rol(autor_id, sv, roles=None):
    """¿La cuenta `autor_id` tiene rol de organizador, staff o host en el servidor `sv` (su sigla)? `roles` es
    `datos/roles_discord.json` (`{rol: {discord_id: [siglas]}}`); sin él, se lee una vez."""
    if roles is None:
        if not _ROLES:
            try:
                with io.open(ROLES_DISCORD, encoding='utf-8') as f:
                    _ROLES.append(json.load(f) or {})
            except (OSError, ValueError):
                _ROLES.append({})
        roles = _ROLES[0]
    did = str(autor_id or '').strip()
    if not did or not sv:
        return False
    for r in ROLES_RESPALDAN:
        d = roles.get(r)
        if isinstance(d, dict) and sv in (d.get(did) or []):
            return True
    return False


def huella_autor(h):
    """La huella de quien publicó la llave `h`: su cuenta, o su usuario si
    es un hallazgo viejo sin cuenta. `''` si no trae ninguno.

    ⚠️ LA MISMA QUE LA DE QUIEN PUBLICÓ UN ANUNCIO (`anuncios.huella_cuenta()`):
    así se sabe que la llave y el anuncio los publicó la misma persona."""
    import anuncios as AN
    x = str(h.get('autor_id') or '').strip() or (
        'u:' + str(h.get('autor') or '').strip().lower() if h.get('autor') else '')
    return AN.huella_cuenta(x)


def autores_conocidos(hallazgos, links=None, guardadas=None):
    """Las huellas de quien ya publicó una llave que cuenta.

    Las guardadas, más las de toda llave anterior a la temporada (`INICIO`:
    la pre-temporada no pasó por esto) y las de toda llave que ya se cargó
    (su mensaje está en `datos/llaves_links.json`). ⚠️ NO las de cualquier
    llave vieja: «DENME MODERADOR LPM» es del 27/09 y nunca se cargó, así que
    su autor sigue siendo nuevo.
    """
    if guardadas is None:
        try:
            with io.open(AUTORES, encoding='utf-8') as f:
                guardadas = (json.load(f) or {}).get('huellas') or []
        except (OSError, ValueError):
            guardadas = []
    if links is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'llaves_links.json'), encoding='utf-8') as f:
                links = json.load(f) or {}
        except (OSError, ValueError):
            links = {}
    cargados = {str(u).rstrip('/').rsplit('/', 1)[-1]
                for us in (links or {}).values() for u in (us or [])}
    out = set(guardadas)
    for h in hallazgos or ():
        k = huella_autor(h)
        if k and (str(h.get('cuando') or '') < TEMP.INICIO_PRUEBA[:19]
                  or str(h.get('msg_id') or '') in cargados):
            out.add(k)
    return out


# ── el podio con mención ───────────────────────────────────────────────
# 🔑 Dlx, 28/09/2026, a «si el podio menciona al campeón (1ER PUESTO:
# @alguien), ¿eso resuelve su nombre solo?»: *«A · sí, como las
# inscripciones»*. RAP EXHIBITION 1/8 (Snake Rap) escribe «1ER PUESTO:
# <@639232575461654538>» y el campeón de su final es ANTORCHA OLÍMPICA, que
# no está en la Lista: la llave misma dice qué cuenta es.
#
# ⚠️ SÓLO LO QUE NO SE PRESTA A DUDA: un renglón del podio con UNA mención,
# contra un lado de UNA persona. Un equipo con dos menciones no dice cuál es
# cuál, y un puesto que aparece dos veces con cuentas distintas (dos
# terceros) tampoco. Lo usa `decidir.por_discord()`, como una inscripción.
#
#: `{'<evento normalizado>|<sv>|<dd/mm>': {'<nombre normalizado>': discord_id}}`
PODIO = os.path.join(BASE, 'datos', 'podio_menciones.json')
#: los equipos que una llave nombra con UN nombre: ver `marcar_equipos()`
EQUIPOS = os.path.join(BASE, 'datos', 'equipos_llaves.json')
_P_SEGUNDO = re.compile(r'SUB\s*-?\s*CAMPEON|\b2\s*(?:DO|ND|°|º)?\s*(?:PUESTO|LUGAR)\b'
                        r'|\bSEGUNDO\s+(?:PUESTO|LUGAR)|🥈')
_P_PRIMERO = re.compile(r'CAMPEON|\b1\s*(?:ER|RO|°|º)?\s*(?:PUESTO|LUGAR)\b'
                        r'|\bPRIMER\s+(?:PUESTO|LUGAR)|🥇')
_P_TERCERO = re.compile(r'\b3\s*(?:ER|RO|°|º)?\s*(?:PUESTO|LUGAR)\b|\bTERCER\s+(?:PUESTO|LUGAR)|🥉')


def menciones_podio(texto):
    """`{1: id, 2: id, 3: id}`: los renglones del podio con UNA sola mención."""
    import unicodedata
    vistos = {}
    for l in str(texto or '').splitlines():
        ids = set(E.MENCION.findall(l))
        if len(ids) != 1:
            continue
        s = ''.join(c for c in unicodedata.normalize('NFKD', l)
                    if not unicodedata.combining(c)).upper()
        if re.search(r'M\.?\s*V\.?\s*P\b', s):
            continue
        p = (2 if _P_SEGUNDO.search(s) else 1 if _P_PRIMERO.search(s)
             else 3 if _P_TERCERO.search(s) else None)
        if p:
            vistos.setdefault(p, set()).update(ids)
    return {p: next(iter(v)) for p, v in vistos.items() if len(v) == 1}


def podio_de_grupo(g, filas, norm_nombre):
    """`{nombre normalizado: id}` de quien sube al podio y la llave menciona.

    1º y 2º salen de la final; 3º, del tercer puesto. `norm_nombre` es la
    clave con que ✅ Decidir busca el nombre (`decidir.norm` sin bandera).
    """
    pos = {}
    for h in g.get('llaves') or []:
        for p, did in menciones_podio(h.get('texto') or '').items():
            pos.setdefault(p, set()).add(did)
    pos = {p: next(iter(v)) for p, v in pos.items() if len(v) == 1}
    if not pos:
        return {}
    r = lambda f: str(f.get('ronda') or '').strip().lower()     # noqa: E731
    fin = [f for f in filas if r(f) == 'final' and f.get('ganador')]
    ter = [f for f in filas if r(f) in ('tercer puesto', 'tercer lugar') and f.get('ganador')]
    lados = {}
    if len(fin) == 1:
        lados[1] = fin[0]['ganador']
        lados[2] = fin[0]['ladoB'] if fin[0]['ladoA'] == fin[0]['ganador'] else fin[0]['ladoA']
    if len(ter) == 1:
        lados[3] = ter[0]['ganador']
    out = {}
    for p, did in pos.items():
        lado = lados.get(p) or ''
        if not lado or E._miembros(lado) or E.MENCION.search(lado):
            continue
        k = norm_nombre(lado)
        if len(k) >= 2:
            out[k] = did
    return out


# ── quién es quién, según la llave ─────────────────────────────────────
# 🔑 Dlx, 01/10/2026: *«mejorar el sistema de detección de llaves y de personas
# automáticamente… el formato, las personas»*. La llave dice más de lo que se
# usaba para identificar a la gente, y lo dice el organizador:
#
#   · `NOMBRE <@id>` en cualquier renglón —el MVP, un podio de dos (`OKAM🇨🇷/
#     MASINO🇨🇱 <@a>/<@b>`)—: el podio con UNA mención ya contaba (Dlx, 28/09,
#     «A · sí, como las inscripciones»), éstos no;
#   · la mención que el lector hizo pasar a la ronda siguiente con un nombre
#     (`<@1273…>` en octavos, «SHULIOT🇦🇷» en cuartos): ese nombre es esa cuenta;
#   · el nombre que crece de una ronda a otra (`escuchar._crecio()`): PARIA en
#     octavos, «PARIA SIN REMEDIO» en cuartos, con el mismo compañero;
#   · y el que pasó de ronda por parecido (19/11/2026): «BTRX» en semis,
#     «botrax» en la final. Una pista, no una prueba: ver `decidir._parecio_de()`.
#
# Va a `IDENTIDAD`, por evento, y lo usa ✅ Decidir (`decidir._cuenta_de()` y
# `decidir.por_discord()`), igual que el podio. Medido el 01/10/2026: de las 39
# preguntas «¿quién es?» abiertas, SHULIOT tenía su cuenta en la propia llave.
#
#: `{'<evento normalizado>|<sv>|<dd/mm>': {'menciones': {nombre normalizado: id},
#:   'crece': [[antes, después], …], 'parecido': [[antes, después], …]}}`
IDENTIDAD = os.path.join(BASE, 'datos', 'identidad_llaves.json')
#: lo que en un renglón del podio es una etiqueta y no un nombre
_ETIQUETA = re.compile(
    r'.*?(?:SUB\s*-?\s*CAMPE[OÓ]N|CAMPE[OÓ]N|M\.?\s*V\.?\s*P\.?'
    # ⚠️ «TERCER LUGAR» entero antes que «TERCER» solo: si no, «LUGAR» quedaba como nombre
    r'|(?:\b(?:PRIMER[OA]?|SEGUND[OA]|TERCER[OA]?)\s*)?(?:PUESTO|LUGAR)'
    # `# SEGUNDO <:TrofeoSegundo:…> : BLOODY` (Urban Freestyle): el puesto sin «PUESTO»
    r'|\bPRIMER[OA]?\b|\bSEGUND[OA]\b|\bTERCER[OA]?\b)'
    r'(?:\s*<a?:\w+:\d+>)?\s*[*_`~|:┋]*\s*', re.I)


def menciones_con_nombre(texto):
    """`{nombre normalizado: discord_id}` de los renglones `NOMBRE <@id>`.

    ⚠️ SÓLO LO QUE NO SE PRESTA A DUDA: tantos nombres como menciones, en el
    mismo orden —`A/B <@a>/<@b>`—, y nunca un renglón de batalla. Un nombre que
    sale con dos cuentas distintas en la misma llave no es de ninguna.
    """
    import unicodedata
    vistos = {}
    for l in str(texto or '').splitlines():
        ms = E.MENCION.findall(l)
        if not ms or E.SEP.search(l) or len(E.DELIMS[1].findall(l)) >= 2 \
                or len(E.DELIMS[0].findall(l)) >= 2:
            continue
        # ⚠️ sin tildes para encontrar la etiqueta; el nombre sólo se usa normalizado
        antes = ''.join(c for c in unicodedata.normalize('NFKD', l[:E.MENCION.search(l).start()])
                        if not unicodedata.combining(c))
        m = _ETIQUETA.match(antes)
        antes = re.sub(r'<a?:\w+:\d+>', ' ', antes[m.end():] if m else antes)
        partes = [x for x in re.split(r'\s*[/+&,]\s*', antes) if E.norm(x)]
        if len(partes) != len(ms):
            continue
        for x, did in zip(partes, ms):
            k = E.norm(x)
            if len(k) >= 2:
                vistos.setdefault(k, set()).add(did)
    return {k: next(iter(v)) for k, v in vistos.items() if len(v) == 1}


def identidad_de_grupo(g):
    """`{'menciones': {nombre normalizado: id}, 'crece': [[antes, después]], 'parecido': [[antes, después]]}` de las
    llaves de un grupo: lo que dicen sus renglones y lo que `resolver()` aprendió
    (`_cambios`, que deja `filas_de()` en cada llave). `{}` si no dice nada.

    🔑 `parecido` (19/11/2026): el que pasó de ronda porque el nombre de la ronda siguiente se le parece —«BTRX» en
    semis, «botrax» en la final de SIX SEVEN STYLE (DDS, 27/10)—. Es una pista y no una prueba: ✅ Decidir lo une sólo
    con las trabas de `decidir._parecio_de()`."""
    menc, crece, parec = {}, [], []
    for h in g.get('llaves') or []:
        for k, did in menciones_con_nombre(h.get('texto') or '').items():
            menc.setdefault(k, set()).add(did)
        for c in h.get('_cambios') or ():
            if c[0] == 'mencion' and E.norm(c[2]):
                menc.setdefault(E.norm(c[2]), set()).add(c[1])
            elif c[0] == 'crece' and [c[1], c[2]] not in crece:
                crece.append([c[1], c[2]])
            elif c[0] == 'parecido' and [c[1], c[2]] not in parec:
                parec.append([c[1], c[2]])
    menc = {k: next(iter(v)) for k, v in menc.items() if len(v) == 1}
    out = {}
    if menc:
        out['menciones'] = menc
    if crece:
        out['crece'] = crece
    if parec:
        out['parecido'] = parec
    return out


def llave_de_broma(g, conocidos, anuncios, nom, sv, fec, inferido=None, por_hora='', roles=None):
    """El motivo para retener una llave como de broma, o `None`.

    De broma = publicada desde `BROMA_DESDE`, por alguien que no está en
    `conocidos` (ningún mensaje del grupo), sin rol de organizador, staff o
    host en ese servidor (`con_rol()`, R5) y sin un anuncio de su servidor
    que la respalde (`llaves_web.anunciado()`).

    🔑 SI EL NOMBRE LO PUSO EL ANUNCIO —una llave sin título, `inferido`: ver
    `anuncio_de_llave()`—, LA HORA SOLA NO LA RESPALDA: cualquiera puede
    publicar una llave en blanco justo después de un anuncio de verdad, y se
    llevaría su nombre. La respalda si ese anuncio lo publicó la misma cuenta.
    """
    hs = g.get('llaves') or []
    if not hs or all(str(h.get('cuando') or '') < BROMA_DESDE for h in hs):
        return None
    if any(huella_autor(h) in conocidos for h in hs):
        return None
    # 🔑 R5: el organizador, el staff o el host de ESE servidor (`con_rol()`)
    if any(con_rol(h.get('autor_id'), sv, roles) for h in hs):
        return None
    quien = ', '.join(sorted({str(h.get('autor') or '?') for h in hs}))
    # 🔴 la sin título que se llama «(sin titulo) 9:49 PM» porque otra de ese día ya es «(sin titulo)» (`choques_sin_titulo()`)
    # no tiene anuncio: su nombre no salió de ninguno, y se la trata como a cualquier llave sin título
    if inferido is not None and not inferido.get('anuncio') and E.norm(nom).startswith(E.norm(SIN_TITULO)):
        inferido, nom = None, SIN_TITULO
    if inferido is not None:
        if inferido.get('autor_h') and inferido['autor_h'] in {huella_autor(h) for h in hs}:
            return None
        return ('la publicó %s, que nunca había publicado una llave, y no trae título: por la hora es «%s», '
                'pero %s. Puede ser de broma. Si es de verdad, «Sí cuenta»'
                % (quien, (inferido.get('nombre') or '').strip(),
                   'ese anuncio lo publicó otra cuenta' if inferido.get('autor_h')
                   else 'no sé quién publicó ese anuncio'))
    if nom == '(sin titulo)':
        return ('la publicó %s, que nunca había publicado una llave, y no trae título (%s): puede ser '
                'de broma. Si es de verdad, «Sí cuenta»' % (quien, por_hora or 'ningún anuncio de %s' % sv))
    import llaves_web as LW
    try:
        dia = datetime.date.fromisoformat(LW.fecha_iso(fec))
    except ValueError:
        dia = None
    if dia and LW.anunciado(nom, sv, dia, anuncios):
        return None
    return ('la publicó %s, que nunca había publicado una llave, y ningún anuncio de %s '
            'la respalda: puede ser de broma. Si es de verdad, «Sí cuenta»'
            % (quien, sv))


def _cuantos_nombres(l):
    """Cuántos nombres trae una línea que no es una batalla."""
    n = len(E.MENCION.findall(l))
    l = E.MENCION.sub(' ', l)
    for x in re.split(r'[,+/|•·]|\s[-–—]\s|^\s*[-–—*]\s*', l):
        k = E.norm(x)
        if 2 <= len(k) <= 28:
            n += 1
    return n


def fase_sin_batallas(texto):
    """La fase previa que lista gente SIN mostrar batallas, o None.

    🔴 LA GUÍA LO DICE CON TODAS LAS LETRAS Y ES LO CONTRARIO DE LO QUE
    HACE UN LECTOR. Parte 2, §12: *«si hay una fase de filtros,
    clasificatoria o cypher sin batallas mostradas, se descarta el evento
    entero. No se procesa "solo la parte clara"»*. Un lector hace
    exactamente eso por diseño: una sección sin batallas no deja filas y
    el evento sigue con el resto — los eliminados en filtros
    desaparecen sin puntos y el evento entra cuando tenía que quedar
    afuera. La guía lo llama *«la diferencia de criterio que más daño
    hace»*.

    ⚠️ Sólo las fases PREVIAS (filtros, clasificatoria, preliminares) y
    un encabezado de cypher. Un evento que se LLAMA «Cypher algo» y trae
    su llave cuenta (§14.2: *«lo que decide es el bracket, no el
    título»*), y una lista de inscriptos antes de la primera ronda no es
    una fase.
    """
    # 🔑 PERO LA NAVE DE FUNA SÍ DICE QUIÉN CAYÓ. Dlx, 29/09/2026, con tres
    # llaves de ejemplo: la fase es una lista con ❌ en los que cayeron, y la
    # final y el podio vienen después. No hay batallas, pero no es «la parte
    # clara» de algo que no se sabe: se sabe quién cayó —no en qué orden, y
    # por eso empatan—. Se carga (`filas_funa()`); lo que §12 descarta es
    # la fase que lista gente sin decir qué les pasó.
    if E.funa_de(texto):
        return None
    halladas = []
    actual, gente, bats = None, 0, 0
    for l in E.unir_continuadas(E.plano(texto or '')).splitlines():
        nombres = E.nombres_de_linea(l)
        m = E.RONDA.search(l)
        cy = bool(CYPHER.search(l)) and not nombres
        if cy or (m and not nombres):
            if actual and gente >= 3 and not bats:
                halladas.append(actual)
            if cy:
                actual = 'CYPHER'
            else:
                # 🔢 también la ronda que dice el número («8vos de Final»): ver `escuchar.nombre_de_ronda()`
                e = E.nombre_de_ronda(m.group(1))
                actual = e if e in FASE_PREVIA else None
            gente, bats = 0, 0
            continue
        if not actual:
            continue
        if nombres:
            bats += 1
        elif not E.PODIO.search(l):
            gente += _cuantos_nombres(l)
    if actual and gente >= 3 and not bats:
        halladas.append(actual)
    return halladas[0] if halladas else None


#: las rondas que pueden ser una PREVIA —un filtro para unos pocos lugares—
PREVIAS = {'FILTROS', 'CLASIFICATORIAS', 'PRELIMINARES'}


def marcar_walkins(filas, textos=(), ids=None, quien=None, sv=None):
    """Anota `Walk-in N: nombre` a quien aparece recien en una ronda avanzada.

    🆚 NI QUIEN DLX DIJO QUE ES LA MISMA PERSONA EN ESE SERVIDOR (`sv`, `por_servidor` de `akas_a_mano.json`, el
    mismo de `otro_en_servidor()`). FVS UNDER (26/09/2026) escribe «Draax» en la primera ronda y «Draxx» en cuartos,
    y los dos son Drexx (Dlx, 12/10/2026, «3. … b»): no se parecen lo bastante, y con el nombre ya cambiado a «Drexx»
    (la segunda pasada, después de ✅ Decidir) menos. Salía «Walk-in 1» y cobraba la mitad de su semifinal. Sólo acá
    y no en `personas()`: ahí cambiaba también cómo se resuelven las llaves de DDF (medido con comparar_lector).

    🔴 Y NO ES WALK-IN QUIEN ESTUVO ANTES CON OTRO NOMBRE (02/10/2026). Oasis
    jugó los octavos de la DOS GENERACIONES UN DESTINO VOL 2 como «Park-Ji
    Sung🇰🇷» y salió «Walk-in 1» en cuartos: el campeón cobró 5.000. `quien`
    (`personas()`) dice de quién es cada nombre por su cuenta —la Lista, los
    AKAs, la inscripción, la mención—, y si la persona ya estaba en una ronda
    anterior, no salteó nada.

    🔴 LA GUIA DE FORMATOS LO TIENE COMO EL ERROR #4 —«walk-in sin
    descuento», 19 de 78 eventos— Y EL LECTOR NO LO MIRABA. Dlx,
    23/09/2026, §4.1: *«alguien aparece por primera vez en cuartos o semis
    sin haber jugado antes. Cobra menos porque se salto camino»*: una ronda
    salteada 50 %, dos 25 %, tres o mas 0 %. Al campeon tambien: «Konan
    aparecio recien en cuartos… cobro 5.000 en vez de 10.000».

    Medido el 24/09/2026: en DESGRACIAS EN TOKYO VOL 11 el ganador de
    ONZASS vs GUS no se presento y PICHULITA entro directo a cuartos.
    Cobraba sus cuartos enteros.

    ⚠️ QUIEN ESTUVO ANTES SE MIRA EN EL TEXTO DE LA LLAVE, NO EN LAS FILAS.
    La primera version miraba las filas ya resueltas, y una batalla de
    octavos que queda sin resolver no deja filas: su gente parecia
    aparecer recien en cuartos. Asi le cayo un walk-in falso a `nhp` en
    ELRAP FECHA 6, que peleo octavos (`fokox 🆚 Sin limites 🆚 nhp`).

    ⚠️ LA NOTA LLEVA EL NOMBRE. El motor aplicaba `Walk-in N` a los DOS
    lados de la batalla —su propio comentario lo documenta como bug
    pendiente de decidir— y la guia lo decide: castiga al que salteo.

    ⚠️ SOLO INDIVIDUALES. Quien aparece por primera vez dentro de un
    equipo es un drafteado o un absorbido (§3.2, §4.1: «no aplica a
    drafteados de pandilla»), no un walk-in. Y no cuenta si se parece a
    alguien de una ronda anterior: `PICHULITAMC` en octavos y `PICHULITA`
    en cuartos son la misma persona escrita distinto — ni si su nombre
    EMPIEZA con el de alguien de antes: `MATI` en octavos y `MATICERNA` en
    cuartos (FFA WORLD CUP, 27/09/2026).

    🔴 UNA RONDA PREVIA QUE NO LLENA LA SIGUIENTE NO ES LA ENTRADA DE TODOS.
    La FFA WORLD CUP (27/09/2026) tuvo FILTROS de tres por UN lugar en
    octavos; los otros quince entraron directo a octavos, como estaba
    armado. Contando desde los filtros, los quince eran «Walk-in 1»: el
    campeón cobraba 5.000 en vez de 10.000. La Guía lo define como *«entrar
    a una llave ya empezada, salteando rondas»*, y nadie saltó nada. Si la
    primera ronda es una previa (filtros, clasificatoria, preliminar) con
    menos batallas que lugares tiene la ronda siguiente, la entrada es la
    siguiente.

    🔴 Y UNA MENCIÓN ES ALGUIEN QUE ESTUVO, con los nombres que se le
    conocen (`ids`: el padrón, sus alias, la inscripción y Discord).
    MARRUECOS EN VENTA V.1 (26/09/2026) escribe los octavos sólo con
    `<@id>`, y `norm()` borra la mención: PROVENZA, que pasó una batalla de
    cuatro donde pasan dos, no quedaba en ninguna fila de octavos y en
    cuartos salía «Walk-in 1» —la mitad de sus puntos— por haber jugado.

    👥 Y UN EQUIPO ESCRITO CON « Y » ES UN EQUIPO, si su llave escribe así
    sus equipos (`equipos.con_y()`, `escuchar._con_su_y()`). DUO STYLE 2 VS 2
    EDICION 4 (DDS, #602, 10/10/2026) juega octavos como «TOBALSILLO Y MARK»
    y cuartos como «MARK Y TOBALSILLO»: para esto era UNA persona que
    aparecía recién en cuartos —«markytobalsillo» no está en octavos, que
    traen «tobalsilloymark», y se parecen 0,667—, así que salía «Walk-in 1»
    y el motor les pagaba la mitad: Mark98 y TOBALSILLO 625 cada uno en vez
    de 1.250. Leída como equipo, cae en la regla de arriba (SOLO
    INDIVIDUALES), igual que escrita con « + ». La « y » se mira en el texto
    de la llave y en las filas, cada uno por su lado: las filas pueden
    traer ya nombres corregidos.
    """
    # 👥 la « y » de esta llave: ver el docstring
    textos = list(textos or ())
    with E.llave_con_y([n for t in textos for _r, bats in E.rondas_de(t) for b in bats for n in b],
                       [f.get(c) for f in filas for c in ('ladoA', 'ladoB')]):
        return _marcar_walkins(filas, textos, ids, quien, sv)


def _marcar_walkins(filas, textos, ids, quien, sv):
    """El cuerpo de `marcar_walkins()`, con la « y » de su llave puesta (`escuchar.llave_con_y()`)."""
    def _k(n):
        return E.norm(E.HISTORIA.sub('', n or ''))

    def _ronda(r):
        r = (r or '').upper()
        return E.ALIAS.get(r, r)

    del_sv = (_otros_por_servidor().get(sv) or {}) if sv else {}

    # las rondas del texto, en orden, con TODOS los nombres que aparecen
    # —tambien los de adentro de un parentesis: son gente que ya peleo—
    en_texto = collections.defaultdict(set)
    n_bat, n_lados = collections.Counter(), collections.Counter()
    for t in textos:
        for ronda, bats in E.rondas_de(t):
            r = _ronda(ronda)
            if r not in E.ORDEN or r == 'TERCER LUGAR':
                continue
            n_bat[r] += len(bats)
            n_lados[r] += sum(len(b) for b in bats)
            for b in bats:
                for n in b:
                    for parte in re.split(r'[+,&()]', n):
                        k = E.norm(parte)
                        if k:
                            en_texto[r].add(k)
                        # la mención, con sus nombres: ver el docstring
                        for did in E.MENCION.findall(parte):
                            for nom in ((ids or {}).get(str(did)) or []):
                                if E.norm(nom):
                                    en_texto[r].add(E.norm(nom))
    for f in filas:
        r = _ronda(f.get('ronda'))
        if r in E.ORDEN and r != 'TERCER LUGAR':
            for lado in (f.get('ladoA'), f.get('ladoB')):
                for parte in re.split(r'[+,&]', lado or ''):
                    k = _k(parte)
                    if k:
                        en_texto[r].add(k)
    rondas = sorted(en_texto, key=E.ORDEN.index)
    if len(rondas) < 2:
        return filas
    pos = {r: i for i, r in enumerate(rondas)}
    # la ronda donde entra la mayoría: la previa que no llena la siguiente, no
    base = 1 if (rondas[0] in PREVIAS and n_bat[rondas[0]]
                 and n_bat[rondas[0]] < n_lados[rondas[1]]) else 0

    # ⚠️ NI EL POKEMON NI EL INVITADO DE HONOR SON WALK-IN (guía, Parte 2,
    # §9.2): el primero no peleó esa ronda y el segundo cobra el 100 %.
    invitados = invitados_de(textos)
    primera = {}   # clave -> (indice de ronda, nombre, fila)
    for f in filas:
        r = _ronda(f.get('ronda'))
        if r not in pos:
            continue
        pk = _pokemones(f)
        for lado in (f.get('ladoA'), f.get('ladoB')):
            if not lado or E._equipo(lado) or re.search(
                    r'[+,&]', E.HISTORIA.sub('', lado)):
                continue
            k = _k(lado)
            # 🕳️ y el lado que nadie sabe quién fue no entró de reemplazo de nadie
            if k in pk or k in invitados or k == E.norm(NO_SE_SABE):
                continue
            if k and (k not in primera or pos[r] < primera[k][0]):
                primera[k] = (pos[r], lado, f)
    for k, (i, nombre, f) in primera.items():
        if i <= base:
            continue
        previos = set().union(*(en_texto[rondas[j]] for j in range(i)))
        if k in previos or E._parecido(k, list(previos)):
            continue
        # o con lo agregado adelante: «ALVA» en octavos y «EMILIO ALVA» en cuartos (FAT BATTLES FECHA 6, 09/10/2026)
        if any(len(p) >= 4 and (k.startswith(p) or p.startswith(k) or k.endswith(p) or p.endswith(k))
               for p in previos):
            continue
        # la misma persona, con otro nombre en una ronda anterior: ver el docstring
        if quien is not None and quien(k) and any(quien(k) & quien(p) for p in previos):
            continue
        # o la misma persona según lo que Dlx dijo de ese servidor: ver el docstring
        if del_sv and any(E.norm(del_sv.get(k, k)) == E.norm(del_sv.get(p, p)) for p in previos):
            continue
        nota = 'Walk-in %d: %s' % (min(i - base, 3), E.HISTORIA.sub('', nombre).strip())
        f['notas'] = ('%s; %s' % (f['notas'], nota)) if f.get('notas') else nota
    return filas


#: la notacion de revivido de la guia (§3.7): `Mco (R)`, `1R`, `2R`
#: 🔴 y sin mayúsculas, y con la palabra (auditoría del 14/10/2026): «onzas.s🇻🇪(r)» (#454) y «Majiztral[rebibido]»
#: (#446) no se veían, y cobraban su puesto entero
REVIVIDO_MARCA = re.compile(r'([^\s⌞\[\]()]{2,}[^⌞\[\]()]*?)\s*(?:\(\s*R\s*\)|\b[123]\s*R\b|'
                            r'[\[(]\s*re[bv]i[bv]id[oa]\s*[\])])', re.I)
#: 🔑 Y LA «R» SUELTA DESPUÉS DE LA BANDERA: `SIX 🇦🇷 R`, `GOCHO 🇨🇴 R` (VOL 18 2VS2).
#: Dlx, 01/10/2026: es revivido y cobra como revivido («C»: la mitad de su
#: puesto final, §3.7). El nombre ya llega sin la R (`escuchar.sin_refuerzos()`);
#: acá se anota quién es. ⚠️ Sólo con bandera antes y el lado cerrándose
#: después: «ROMEO R» sin bandera es un nombre
REVIVIDO_R = re.compile(r'([^\s⌞⌝\[\]()+,&*]{2,}(?:[ \t]+[^\s⌞⌝\[\]()+,&*]+)*?)[ \t]*'
                        + E._BANDERA + r'{2}[ \t]+R(?=[ \t*_]*(?:[\]⌝+,&]|🆚|$))', re.M)


def marcar_revividos(filas, textos=(), formato='', cuenta=None):
    """Anota `Revivido: nombre` a quien pierde y vuelve a entrar.

    `formato`: lo que dice el ANUNCIO del evento (su modalidad y su nombre, ver `formato_de()`). LA REDENCIÓN VOL.4 y
    GENESIS BATTLES dicen «MODALIDAD: Pandillas» en el anuncio y nada en la llave: el formato sale de cualquiera de los
    dos.

    🔴 EL FENOMENO MAS FRECUENTE DE LA GUIA, Y EL LECTOR NO LO VEIA. Dlx,
    23/09/2026, §3.7: *«aparece 33 veces en 78 eventos. Alguien pierde, y
    vuelve a entrar al torneo. Regla: el revivido cobra el 50 % de su
    posicion FINAL, y ademas conserva los puntos de la ronda donde perdio
    la primera vez»*. Medido el 24/09/2026 en la T1:

        Snow      VOL.12    pierde la semi en dupla, gana la final en trio
        Colesito  VOL.12    pierde la semi en dupla, sale subcampeon en trio
        nc        CARABOBO  pierde cuartos con g8, sube con Mcnadie

    Cobraban los dos puestos enteros (Snow 5.958 donde le tocan 4.291).

    Se reconoce de tres maneras, las tres de la guia:
      · la notacion `(R)`, `1R`, `2R` al lado del nombre;
      · el mismo nombre dos veces en la misma ronda (el segundo es el
        revivido: «de arriba hacia abajo»);
      · quien pierde una batalla y aparece en otra de la misma ronda o de
        una posterior —el absorbido de §3.2 es exactamente esto—.

    ⚠️ EL TERCER PUESTO NO CUENTA COMO VOLVER: los que pierden la semi lo
    juegan por reglamento. Y la batalla del podio tampoco (no se peleo).
    """
    def _k(n):
        return E.norm(E.HISTORIA.sub('', n or ''))

    def _r(f):
        r = (f.get('ronda') or '').upper()
        r = E.ALIAS.get(r, r)
        return E.ORDEN.index(r) if r in E.ORDEN else -1

    def _miembros(lado):
        # ⚠️ LA HISTORIA SE SACA ANTES DE PARTIR: `SAITO(blody+cj)` partido
        # por `+` dejaba un integrante `cj)`, y CJ parecia volver a semis
        # en ELRAP FECHA 6. Mismo error que ya tuvo `escuchar.resolver`.
        return [p for p in (_k(x) for x in re.split(
            r'[+,&]', E.HISTORIA.sub('', lado or ''))) if p]

    def _de_equipo(p, lado):
        """¿La bandera de `p` es la del EQUIPO y no la suya? Dos banderas en esa parte, o el lado entero con la misma."""
        bs = set(E._banderas(p))
        if len(bs) > 1:
            return True
        ms = [x for x in re.split(r'[+,&]', E.HISTORIA.sub('', lado or '')) if _k(x)]
        return len(ms) > 1 and all(set(E._banderas(x)) == bs for x in ms)

    def _otra_bandera(lado, m, h):
        """¿El `m` de `lado` y el `m` de la fila `h` llevan banderas distintas? Entonces son dos personas.

        🔴 SALVO TRES CASOS, DONDE LA BANDERA NO ES DE ESA PERSONA (auditoría del 19/11/2026, punto 15). La regla nació
        para ZETRYKO (abajo), y saltaba también al drafteado o al revivido de un equipo:
          · ESA PARTE TRAE DOS BANDERAS: IDS V.2 (URBF, 12/10, #464) escribe «🇺🇾 SOSA ONDADISKO 🇨🇱», el lector lo
            arma «.SosaATR + ONDADISKO 🇨🇱 🇺🇾», y la final «… + ONDADISKO 🇨🇱»: Ondadisko quedaba semifinal y no
            subcampeón;
          · TODO EL LADO CON LA MISMA: QCYO RAPEEN 10 (FFA, 03/11, #565) gana la final con «agus🇦🇷+six🇦🇷+geoka🇦🇷» y
            Geoka había perdido la semi como «geoka 🇧🇫»: quedaba semifinal y no campeón, sin su 🥇. ALL VALLEY (FFA,
            11/11, #609): «nc🇲🇿+gocho🇲🇿+tenor🇲🇿» pierde cuartos y gocho y tenor vuelven en otro equipo, con las suyas;
          · EL NOMBRE ES DE UNA SOLA FILA DE LA LISTA: es la regla de Dlx del 25/09 —*«la bandera no siempre es
            decoración»*, pero sí lo es para quien ya está en la Lista—. QCYO RAPEEN 17 (FFA, 15/11, #647): «ezee🇧🇷»
            pierde la semi y «ezee🇦🇷» llega a la final; Eze cobraba 5.125 donde le tocan 3.875. Salvo que la bandera
            señale a otro de la Lista (`quien_por_bandera()`: «CARLOS🇪🇨» es Carlosss).
        Y LOS DE `apartes` SE SEPARAN SIEMPRE: la propia llave los puso en dos batallas de la misma ronda con dos
        banderas (`homonimos_de_ronda()`), así que ahí la bandera sí dice quién es cada uno.

        🔴 Y TAMBIÉN, SIEMPRE, LOS QUE DLX DECLARÓ DOS PERSONAS QUE SÓLO CAMBIAN DE BANDERA (revisión del 20/11/2026).
        La regla de la fila única es la mitad de la de Dlx del 25/09; la otra mitad es su excepción: la guía de formatos
        (23/09/2026, parte 5) tiene «Zeta 🇨🇴 ≠ Zeta 🇲🇽» en `no_confundir` de `akas.json`, y `rankings._grafia()` ya lo
        respeta (`_POR_BANDERA`: «aunque Zeta esté en el padrón, ahí la bandera manda»). Zeta tiene una sola fila en la
        Lista, así que sin esto el Zeta 🇨🇴 de SR y el Zeta 🇲🇽 de La Copa Underap se juntaban como un revivido en
        cuanto uno perdiera y el otro siguiera en la misma llave. Con d9a5423b4^ no salía ninguna nota; con d9a5423b4,
        «Revivido: Zeta 🇨🇴». Es un par con las dos claves iguales: `escuchar._distintos()` lo guarda como
        `frozenset({'zeta'})`.
        ⚠️ «Volk 🇲🇽 y volk 🇨🇴 NO se juntan» (Dlx, 24/09/2026) está escrito en el `_leeme` de `akas_a_mano.json` y no
        en `no_confundir`, así que esto no lo ve. Y sumarlo ahí no es gratis: `rankings._grafia()` separa por la bandera
        ESCRITA EN EL NOMBRE, y el #354 guarda «Volk 🇲🇽» mientras el #353, el #501 y el #504 guardan «Volk» con «mx»
        aparte. Medido el 20/11 con `rankings.agregar()` sobre `t1_resultados.json`: Volk pasaba de 6.375 a dos filas de
        la vitrina, «Volk» 3.750 y «Volk 🇲🇽» 2.625 —la misma persona partida en dos—. Va aparte.
        """
        def _de(x):
            return [p for p in re.split(r'[+,&]', E.HISTORIA.sub('', x or '')) if _k(p) == m]
        aca = [(p, lado) for p in _de(lado)]
        alla = [(p, x) for x in (h.get('ladoA'), h.get('ladoB')) for p in _de(x)]
        if not (aca and alla and all(E._banderas(a) and E._banderas(b) and E._banderas(a) != E._banderas(b)
                                     for a, _l in aca for b, _l2 in alla)):
            return False
        if m in apartes or frozenset([m]) in E._distintos():
            return True
        if any(_de_equipo(p, l) for p, l in aca + alla):
            return False
        return not _una_fila(m, [p for p, _l in aca + alla])

    def _una_fila(m, partes):
        """¿`m` es de una sola persona de la Lista (con sus AKAs), y ninguna bandera señala a otra?"""
        idx, lista = _personas_base()
        if len({p for p in idx.get(m) or () if p in lista}) != 1:
            return False
        padron, firmas = _datos_bandera()
        return not any(quien_por_bandera(p, padron, firmas) for p in partes)

    revividos = {}
    # 🔑 EN UN DRAFT, QUIEN VUELVE DENTRO DE UN EQUIPO ES UN DRAFTEADO, no
    # un revivido (guía, Parte 2, §9.1 y §11.1): cobra su eliminación Y su
    # parte del equipo al 100 %. En la llave se ven igual, así que lo
    # decide que la llave diga que es un draft.
    es_draft = any(E.DRAFT.search(t or '') for t in textos) or bool(E.DRAFT.search(formato or ''))
    # 👥 los que la llave puso con dos banderas en la misma ronda: ver `_otra_bandera()`. Nunca en un draft
    _sv = next((f.get('servidor') for f in filas if f.get('servidor')), '')
    apartes = set() if es_draft else {k for t in textos for k, d in homonimos_de_ronda(t or '', _sv).items()
                                      if d['es'] != 'uno'}
    # 🪪 y los que la cuenta que se anotó dijo que son dos: ver `de_la_cuenta()`
    apartes |= getattr(cuenta, 'separar', frozenset())
    drafteados = set()
    # 1. la notacion, en el texto crudo: `(R)`, `1R` y la «R» suelta después de la bandera
    for t in textos:
        # ⚠️ la primera, sólo si hay una marca (19/12/2026): sin marcos en el texto prueba cada lugar contra todo lo que sigue, y
        # `19 CUP X GDF` (DDF, 02/12) tardaba minutos. Ver `escuchar._por_negrita()`
        for m in (list(REVIVIDO_MARCA.finditer(t or '')) if E._MARCA_REVIVIDO.search(t or '') else []) + \
                list(REVIVIDO_R.finditer(t or '')):
            k = E.norm(m.group(1))
            if k:
                revividos.setdefault(k, m.group(1).strip())
    # 2 y 3. perdio y volvio a aparecer
    validas = [f for f in filas
               if _r(f) >= 0 and 'TERCER' not in (f.get('ronda') or '').upper()
               and 'podio' not in (f.get('notas') or '').lower()]
    for i, f in enumerate(validas):
        g = f.get('ganador') or ''
        perdedor = f.get('ladoB') if g == f.get('ladoA') else f.get('ladoA')
        gan_m = set(_miembros(g))
        for m in _miembros(perdedor):
            for j, h in enumerate(validas):
                if j == i or _r(h) < _r(f):
                    continue
                # ⚠️ EL POKEMON NO VUELVE: aparece sin pelear (§10.3).
                if m in _pokemones(h):
                    continue
                ma, mb = _miembros(h.get('ladoA')), _miembros(h.get('ladoB'))
                # ⚠️ CON OTRA BANDERA ES OTRA PERSONA (FAT BATTLES FECHA 6, 09/10/2026: «🇨🇴 ZETRYKO» perdió octavos y
                # «ZETRYKO 🇨🇱» siguió hasta ser campeón; no es un revivido)
                if m in ma + mb and _otra_bandera(perdedor, m, h):
                    continue
                if m in ma + mb:
                    # ⚠️ las filas de una amenaza partida comparten al que
                    # PASO, no al que perdio: el perdedor de una fila de
                    # «triple» no reaparece en otra de la misma batalla
                    lado_m = ma if m in ma else mb
                    en_equipo = len(lado_m) > 1
                    # 🔑 EL ABSORBIDO, POR LA FORMA (Dlx, 14/10/2026, a «el equipo que gana suma a alguien que le
                    # perdió, y la llave no dice pandillas»: *«Sí, drafteado»*). Vuelve en una ronda posterior adentro
                    # del equipo de quien le ganó: el ganador se lo llevó. TOKYO VOL.12 (#355), CIUDAD GÓTICA (#428) e
                    # IDS V.2 (#464) no lo decían en ningún lado, y en IDS V.2 NC salía revivido y Ondadisko —lo mismo
                    # del otro lado— no
                    absorbido = en_equipo and _r(h) > _r(f) and bool(gan_m & set(lado_m))
                    if ((es_draft and en_equipo) or absorbido) and m not in revividos:
                        drafteados.add(m)
                    else:
                        revividos.setdefault(m, m)
                    break
    drafteados -= set(revividos)
    if not revividos and not drafteados:
        return filas
    # la nota va en la PRIMERA fila donde aparece, con el nombre como esta
    # escrito ahi, para que el motor lo resuelva igual que al resto
    puesto = set()
    for f in sorted(validas, key=_r):
        for lado in (f.get('ladoA'), f.get('ladoB')):
            for parte in re.split(r'[+,&]', lado or ''):
                k = _k(parte)
                if k in puesto or not (k in revividos or k in drafteados):
                    continue
                puesto.add(k)
                que = 'Revivido' if k in revividos else 'Drafteado'
                nota = '%s: %s' % (que, E.HISTORIA.sub('', parte).strip())
                f['notas'] = ('%s; %s' % (f['notas'], nota)) if f.get('notas') else nota
    return filas


_ANUNCIOS = [None]


def _anuncios():
    if _ANUNCIOS[0] is None:
        try:
            with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as f:
                _d = json.load(f) or {}
                # 🚪 y los de los servidores en Tier 4: acá sólo dan el nombre de su llave
                _ANUNCIOS[0] = (_d.get('anuncios') or []) + ((_d.get('reconocidos') or {}).get('anuncios') or [])
        except (OSError, ValueError):
            _ANUNCIOS[0] = []
    return _ANUNCIOS[0]


#: «este anuncio es de esta llave»: el evento arranca entre cinco horas antes y
#: una después de la llave. La misma ventana de `nombre_vidas()` y de la página
#: (`llaveDeEvento()`).
ANTES_MS, DESPUES_MS = 3600000, 5 * 3600000
#: el nombre que le dio su anuncio a cada llave sin título, por mensaje: ver
#: `anuncio_de_llave()`. Se guarda porque el anuncio se va del canal y la llave
#: no: sin esto volvería a «(sin titulo)» —otro evento, otro número—.
NOMBRES = os.path.join(BASE, 'datos', 'nombres_llaves.json')
#: 🔑 el formato de cada evento según su anuncio, `evento|sv|fecha -> «modalidad · nombre del anuncio»`. Se guarda
#: porque el anuncio se va de `datos/anuncios.json` (son los últimos de cada canal) y la llave se vuelve a leer: sin
#: esto, un evento de pandillas volvería a tener «revividos» el día que su anuncio sale de la lista. Ver `formato_de()`
FORMATOS = os.path.join(BASE, 'datos', 'formatos_llaves.json')


def _formatos_guardados(ruta=None):
    try:
        with io.open(ruta or FORMATOS, encoding='utf-8') as f:
            return (json.load(f) or {}).get('eventos') or {}
    except (OSError, ValueError):
        return {}


#: 👥 lo de entre paréntesis que NO es un integrante, aunque el evento sea un draft: marcas y notas del organizador
_PAR_NO_ES = re.compile(r'^\s*(?:\d*\s*[RPS]|pok[eé]mon|reviv\w*|revived|re+mplazo|suplente|default|extra\b.*|comod[ií]n'
                        r'|invitad[oa])\s*$', re.I)
#: un nombre de la llave con su paréntesis pegado: «snow🇨🇴(gian🇨🇦+pelota🇵🇾)». Lo de antes, sin separadores de equipo
#: ni marcos: es UNA persona (con un «+» antes es el pokémon de un equipo, `escuchar.sin_refuerzos()`)
_PAR_DRAFT = re.compile(r'(?P<antes>[^\s\[\]⌞⌝⌜⌟「」『』+,&()（）:][^\[\]⌞⌝⌜⌟「」『』+,&()（）\n]*?)[ \t]*[(（][ \t]*'
                        r'(?P<dentro>[^()（）\n]+?)[ \t]*(?:[)）]|(?=[\]⌝」』\n]|$))')


def parentesis_de_draft(texto):
    """👥 EN UN DRAFT, `X(Y+Z)` SON X, Y y Z: el equipo de X con los que se llevó. El texto con esos lados en «+».

    🔴 QCYO RAPEEN 19 (#735, FFA, 29/11/2026, anunciado «pandillas») escribe sus equipos así: en la semi
    `snow🇨🇴(gian🇨🇦)` y `Park-Ji Sung🇰🇷(Fokox🇲🇽)`, en la final `snow🇨🇴(gian🇨🇦+pelota🇵🇾)` contra `Park-Ji Sung🇰🇷(Fokox🇲🇽+
    familiafortunayexito🇫🇷)`, y el podio igual. El lector borraba el paréntesis —`equipos._PAREN`, la regla de ELRAP
    FECHA 6 (#353, 24/09), donde es «a quién le ganó»— y la final quedaba Park-Ji Sung contra Snow, de a uno: Oasis
    cobró 10.000 solo, y Fokox, familiafortunayexito, Gian y pelota se quedaron sin su parte de la final.

    ⚠️ SON LOS DEL EQUIPO Y NO «A QUIÉN LE GANÓ», MEDIDO EN ESA LLAVE: en los cuartos de tres, el que gana tiene UNO
    entre paréntesis aunque le ganó a dos (snow le ganó a gian y a trelok: `snow(gian)`), que es el «pasa y llévate a
    1» de las pandillas (Dlx, 14/10/2026: *«si tú ganas, eliges a quien quieres llevarte»*); y en la final Snow suma a
    «pelota🇵🇾», que no es el que perdió la semi (Lrs) sino su compañero —la cuenta que se anotó «evanbourne» es la que
    se anotó «pelotadel10»—. Con «a quién le ganó», ahí diría Lrs.

    ⚠️ SÓLO EN UN DRAFT (`E.DRAFT`, en el anuncio o en la llave) y sólo pegado a UNA persona: pegado a un equipo
    (`Zignos + Presagio(SIX)`) es el pokémon (Dlx, 08/10/2026), y fuera de un draft sigue siendo la historia o el
    refuerzo. Las marcas —`(R)`, `(P)`, `(Revivido)`, `(REMPLAZO)`, `(SUPLENTE)`…— no son nadie (`_PAR_NO_ES`).
    Medido sobre las 371 llaves de la T1: la única de un draft con un nombre entre paréntesis es la #735."""
    def _uno(mo):
        dentro = mo.group('dentro').strip()
        if _PAR_NO_ES.match(dentro) or not re.search(r'[^\W\d_]', E.norm(dentro) or ''):
            return mo.group(0)
        # lo que va antes en el MISMO lado: si ya es un equipo, el paréntesis es su pokémon
        lado = re.split(r'[\[⌞⌜「『:：⌝⌟\]」』]|🆚|\bvs\.?\b', mo.string[:mo.start()].split('\n')[-1], flags=re.I)[-1]
        if re.search(r'[+,&]', lado):
            return mo.group(0)
        return mo.group('antes').rstrip() + ' + ' + dentro
    return _PAR_DRAFT.sub(_uno, str(texto or ''))


def capitan_de_draft(filas):
    """👥 EN EL DRAFT CON PARÉNTESIS, EL QUE «TAMBIÉN PASA» Y VUELVE ADENTRO DEL MISMO EQUIPO NO PASÓ: SE LO LLEVARON.

    En la #735 (qcyo rapeen 19) los cuartos son de a tres —«gian 🆚 snow 🆚 trelok»— y en la semi aparece
    `snow🇨🇴(gian🇨🇦)`: ganó snow y se llevó a gian. Leído con `parentesis_de_draft()` la semi es «snow + gian», y como
    los dos aparecen después, el lector los daba por «pasan 2»: gian no cobraba su eliminación, que en un draft es suya
    ENTERA aparte de su parte del equipo (guía §9.1). Si TODOS los que pasaron una batalla van juntos en UN lado de la
    ronda siguiente, pasó sólo el primero de ese lado —el de afuera del paréntesis— y los otros cayeron ahí; los marca
    después `marcar_revividos()` como drafteados. Sólo para las llaves que `parentesis_de_draft()` cambió."""
    def _k(x):
        return E.norm(E.HISTORIA.sub('', x or ''))

    def _r(f):
        r = (f.get('ronda') or '').upper()
        r = E.ALIAS.get(r, r)
        return E.ORDEN.index(r) if r in E.ORDEN else -1

    out, i = [], 0
    while i < len(filas):
        f = filas[i]
        nota = str(f.get('notas') or '')
        m = re.search(re.escape(TAMBIEN_PASA) + r'\s*([^;|·]+)', nota)
        if not m or not f.get('ganador'):
            out.append(f)
            i += 1
            continue
        grupo = [f]
        while (i + len(grupo) < len(filas) and filas[i + len(grupo)].get('ganador') == f.get('ganador')
               and filas[i + len(grupo)].get('notas') == f.get('notas') and filas[i + len(grupo)].get('ronda') == f.get('ronda')):
            grupo.append(filas[i + len(grupo)])
        i += len(grupo)
        pasan = [f['ganador']] + [x.strip() for x in m.group(1).split(' / ') if x.strip()]
        kp = [_k(x) for x in pasan]
        r0 = _r(f)
        sig = min((_r(g) for g in filas if _r(g) > r0), default=None) if r0 >= 0 else None
        capitan = None
        for g in (g for g in filas if sig is not None and _r(g) == sig):
            for lado in (g.get('ladoA'), g.get('ladoB')):
                ms = [_k(x) for x in re.split(r'[+,&]', E.HISTORIA.sub('', lado or '')) if _k(x)]
                if len(ms) > 1 and all(k in ms for k in kp):
                    capitan = next((p for p, k in zip(pasan, kp) if k == ms[0]), None)
        if capitan is None:
            out += grupo
            continue
        base = re.sub(r';?\s*' + re.escape(TAMBIEN_PASA) + r'\s*[^;|·]+', '', nota)
        base = re.sub(r'(triple \(\d+ bandas), pasan \d+\)', r'\1)', base).strip('; ')
        perdieron = [g.get('ladoB') if g.get('ladoA') == f['ganador'] else g.get('ladoA') for g in grupo]
        for x in perdieron + [p for p in pasan if p != capitan]:
            out.append(dict(f, ladoA=capitan, ladoB=x, ganador=capitan, notas=base))
    return out


def formato_de(anuncio):
    """Lo que un anuncio dice del formato: su modalidad y su nombre («Pandillas · LA REDENCION VOL.4»), o ''.

    🔑 Dlx, 14/10/2026 (LA BELLA ARTE DE LA DESGRACIA VOL 6 PANDILLAS): *«el formato de pandillas: si tú ganas, eliges a
    quien quieres llevarte… no es revivido»*. El formato manda sobre cómo se lee quién vuelve, y muchas llaves no lo
    escriben: LA REDENCIÓN VOL.4 y GENESIS BATTLES lo dicen sólo en el anuncio (`MODALIDAD: Pandillas`)."""
    a = anuncio or {}
    return ' · '.join(x for x in (str(a.get('modalidad') or '').strip(), str(a.get('nombre') or '').strip()) if x)
#: 🔑 el título que no dice qué evento es: la llave lleva el nombre de su anuncio (ver el bucle de `main()`, 12/10/2026)
#: ⚠️ «TORNEOS» también, y no sólo el singular (#620, LKR, 05/11/2026: el evento quedó «TORNEOS», que es el nombre del
#: canal de voz en la captura que Caliz subió media hora después de la llave). ⚠️ Esto mira el título de la LLAVE: el
#: nombre del #620 vino del anuncio y está guardado en `datos/nombres_llaves.json`, así que no cambia. Que un anuncio
#: con un nombre así no nombre la llave espera la regla de las dos «(sin titulo)» del mismo día (punto 2 de la
#: auditoría del 19/11): sin el anuncio, el #620 sería «(sin titulo)» como el #619 y los dos caerían en un evento solo.
#: 🏷️ Y LA PLANTILLA SIN LLENAR (punto 36 de la auditoría, 19/11/2026): «__ Inserte Nombre de la Compe __» (#470, FFA,
#: 14/10) y «ORDEN DEL CHYPHER» (#596, FFA, 05/11) tenían a mano el anuncio de la misma cuenta con el nombre de verdad
#: —FREESTYLE LEAGUE, 7 minutos antes; LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6, 14 minutos antes— y no lo tomaron:
#: el `match` con `^\s*` no pasaba los subrayados, y las dos frases no estaban. Ahora va con `search` (ver
#: `titulo_vacio()`): el título entero, con lo que lo adorna alrededor («__ BRACKET __»), o la plantilla de
#: `llaves_web.PLANTILLA`, que es la misma que mira la página
import llaves_web as _LWT                                # noqa: E402
TITULO_VACIO = re.compile(r'^[\W_]*(?:el\s+|la\s+)?(?:bracket|brackets|llave|llaves|cuadro|fixture|torneos?|compe|'
                          r'competencia)(?:\s+(?:del?|de la)\s+(?:torneo|evento|compe|competencia))?[\W_]*$|'
                          + _LWT.PLANTILLA.pattern, re.I)


def titulo_vacio(nom):
    """¿El título de la llave no dice qué evento es? `TITULO_VACIO` con `search`: «BRACKET DEL TORNEO», «TORNEOS»,
    «__ Inserte Nombre de la Compe __», «ORDEN DEL CHYPHER»; «TORNEO CLANDESTINO V.2» o «COPA X», no."""
    return bool(TITULO_VACIO.search(str(nom or '')))


def _hora_et(ms):
    """`ms` -> «5:33 PM», en hora del este."""
    t = datetime.datetime.fromtimestamp(ms / 1000.0, datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        t = t.astimezone(ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        t = t.astimezone(datetime.timezone(datetime.timedelta(hours=-4)))
    return t.strftime('%I:%M %p').lstrip('0')


def anuncio_de_llave(g, anuncios=None, tomados=()):
    """El anuncio de una llave SIN título: `(anuncio, cómo)`, o `(None, por qué)`.

    🔑 Dlx, 03/10/2026, con la KISS OF SHINIGAMI de FFA, que no se cargó: *«no
    en todos los servidores ponen nombres… ¿cómo detectás que esta llave es para
    este evento? ¿Por el tiempo que ambos fueron anunciados o por la persona que
    anunció esos 2?»*. Por las dos, en ese orden:

    1. LA HORA: los anuncios de su servidor cuyo evento arranca entre cinco
       horas antes y una después de la primera llave del grupo (su horario,
       `cuando.momento()`; sin horario, cuándo se publicó), menos los que ya
       tienen su llave (`tomados`).
    2. LA PERSONA: si quedan dos o más, el que publicó la misma cuenta que la
       llave (`autor_h` de `bot/anuncios.py`, contra `huella_autor()`).
    3. Si todavía son dos o más, ninguno: un nombre adivinado es un evento
       mal identificado que nadie ve.

    ⚠️ LA HORA NOMBRA PERO NO RESPALDA a quien nunca publicó una llave: eso lo
    decide `llave_de_broma()`, que pide además la misma cuenta.

    🔴 UN AFICHE SIN HORA NO ES CANDIDATO SI SU CUENTA ANUNCIÓ OTRO CON HORA (auditoría de los lectores, 19/11/2026;
    achicada en la revisión del frente del 20/11, ver el filtro de abajo).
    El #651 de DDF (15/11) se cargó «(sin titulo)» porque a esa hora había dos:
    RED BULL INTERNACIONAL («18:00🇨🇱») y el afiche «321 BATALA», que no dice la
    hora —sólo «DOMINGO 15 DE NOVIEMBRE»— y entraba por la de publicación. Los dos
    eran de la misma cuenta y la llave de otra, así que no se elegía ninguno. El
    18/11 el afiche salió de `datos/anuncios.json`, quedó uno solo y la llave ya
    cargada pasó a llamarse RED BULL INTERNACIONAL: otro evento, una pregunta que
    sobraba (la #34) y la #17, que seguía abierta con el link del #651 ya pagado.
    ⚠️ SÓLO EL AFICHE (`de_imagen`, `bot/anuncios.py`): un anuncio de texto sin
    horario sigue entrando por cuándo se publicó, que es la regla de arriba.
    Medido el 20/11 sobre las 18 llaves sin título del caché del lector: con los
    anuncios que había al cargarlo (del 16 al 18/11) cambia sólo el #651, de
    ninguno a RED BULL INTERNACIONAL; con los de hoy y con los 565 de la historia
    de `anuncios.json`, ninguna (en la historia el #651 sigue con dos: RED BULL
    INTERNACIONAL se anunció dos veces). Las 2 con título de una cuenta nueva, que
    también pasan por acá, no cambian. Sacar a todo anuncio sin horario le quitaba
    el suyo a 1 de las 7 que lo tienen hoy (a 2 con la historia entera).
    """
    import cuando as CU
    hs = g.get('llaves') or []
    ts = [x for x in (_ms_de(h.get('cuando')) for h in hs if h.get('cuando')) if x is not None]
    if not ts:
        return None, 'sin hora'
    t0 = min(ts)
    sv = codigo_servidor(hs[0].get('guild'))[0]
    cands = []
    for a in (anuncios if anuncios is not None else _anuncios()):
        if a.get('servidor') != sv or not (a.get('nombre') or '').strip():
            continue
        if str(a.get('msg_id') or '') in tomados:
            continue
        mo = CU.momento(a)
        ti = _ms_de(mo or a.get('cuando'))
        if ti is None or not ti - ANTES_MS <= t0 <= ti + DESPUES_MS:
            continue
        cands.append((abs(t0 - ti), a, mo is None and bool(a.get('de_imagen'))))
    # 🖼️ EL AFICHE SIN HORA SALE SÓLO SI SU MISMA CUENTA ANUNCIÓ OTRO CON HORA EN LA VENTANA (revisión del frente,
    # 20/11/2026). Sacarlo siempre era más ancho de lo que se midió: 3 de las 4 llaves de la T1 que tomaron su nombre
    # de un afiche se habrían quedado sin nombre —LOS QUE MANDAN 95 (FFA, 15/10), Freestyle Master Series ZZZ (#562,
    # LKR, 02/11) y TORNEOS (#620, LKR, 05/11)—: en las tres el afiche era el único candidato (con el anuncios.json del
    # commit en que apareció cada uno: antes, su nombre; sacándolo siempre, ninguno). La medición de arriba no las
    # veía porque son más viejas que el caché. Y sacarlo siempre dejaba de frenar una adivinanza: un afiche sin hora
    # que comparte la ventana con un anuncio de OTRA cuenta (FFA 05/10 y 15/10, DDF 24/10) ya no hacía «dos o más»,
    # y la llave se llevaba el nombre del otro. El #651 es justo el caso de la misma cuenta: RED BULL INTERNACIONAL
    # y «321 BATALA» los publicó 510af39b195956df, y ahí el que dice la hora manda
    con_hora = {c[1].get('autor_h') for c in cands if not c[2] and c[1].get('autor_h')}
    cands = [(d, a) for d, a, sin_hora in cands if not (sin_hora and a.get('autor_h') in con_hora)]
    if not cands:
        return None, 'ningún anuncio de %s a esa hora' % sv
    def _de(a):
        p = _ms_de(a.get('cuando'))
        return '«%s», anunciado a las %s' % (a['nombre'].strip(), _hora_et(p)) if p else '«%s»' % a['nombre'].strip()
    if len(cands) == 1:
        return cands[0][1], '%s: el único de %s a esa hora' % (_de(cands[0][1]), sv)
    mias = {huella_autor(h) for h in hs} - {''}
    propios = [c for c in cands if c[1].get('autor_h') and c[1]['autor_h'] in mias]
    if len(propios) == 1:
        return propios[0][1], '%s: de %d anuncios a esa hora, el de la misma cuenta' % (_de(propios[0][1]), len(cands))
    return None, '%d anuncios de %s a esa hora (%s)' % (
        len(cands), sv, ', '.join(_de(c[1]) for c in sorted(cands, key=lambda c: c[0])))


def nombre_de_plantilla(g, nom, anuncio, cargadas=None, de_anuncio=None):
    """El nombre de una llave cuyo TÍTULO no dice qué evento es (`titulo_vacio()`): el de su anuncio (`anuncio`, el de
    `anuncio_de_llave()`), si lo publicó la MISMA cuenta que la llave. `(nombre, por qué)` o `(None, por qué no)`.

    🏷️ Punto 36 de la auditoría de los lectores (19/11/2026): #470 «__ Inserte Nombre de la Compe __» (FFA, 14/10) y
    #596 «ORDEN DEL CHYPHER» (FFA, 05/11) tenían el anuncio de su misma cuenta —FREESTYLE LEAGUE, 7 minutos antes; LA
    SUPERVIVENCIA DEL MAS FUERTE la vuelta #6, 14 minutos antes— y quedaron con la plantilla. Sirve para las dos ramas
    de `main()`: la cuenta nueva (12/10/2026) y la que ya publicó llaves, que antes no miraba el título.

    Y SI NO ESTÁ SEGURO, LA LLAVE SE QUEDA CON SU TÍTULO, que es lo que hacía siempre:
    - 🔴 la llave YA CARGADA no se renombra (`cargadas`, por el link de su mensaje): el nombre es un tercio de la
      identidad y con otro entra como OTRO evento —la regla del 07/10, la PRITTY FREE 3 (#417) con el #412 cargado—.
      Los cuatro de la auditoría están cargados: se arreglan sólo al mostrarlos (`llaves_web.nombre_visible()`).
    - un anuncio de otra cuenta no nombra una llave con título: la hora sola no alcanza.
    - ⚠️ el nombre con número que YA ES de otro evento cargado de ese servidor, otro día, no se copia: el número dice
      que es aquél. #530 «NOMBRE DE LA COMPETENCIA» (DDF, 26/10, 6:03 PM): 3 minutos antes, el anuncio «GRISELDA
      RECORDS VOL. 6», que es el nombre del #511 del 25/10.
    - dos anuncios distintos que se llaman igual el mismo día ya son de otro evento (`de_anuncio`, como en las sin
      título): el título queda.
    - 🔴 y un nombre que YA ES de un evento cargado de ese servidor ESE MISMO día, con otros links, tampoco (revisión
      del 20/11/2026). Ahí la identidad (nombre, servidor, fecha) quedaría igual a la de aquél, `ya_cargada()` la deja
      pasar porque saltea los que se llaman igual, y las filas se juntarían con las del evento cargado. Casi siempre
      lo frena `tomados` —el anuncio de la llave con título ya quedó tomado por su nombre—, pero no si esa llave no
      está en la lectura de esa corrida."""
    if not titulo_vacio(nom):
        return None, 'el título dice qué evento es'
    hs = g.get('llaves') or []
    if not anuncio or not hs:
        return None, 'sin anuncio a esa hora'
    nuevo = (anuncio.get('nombre') or '').strip()
    if not nuevo or titulo_vacio(nuevo):
        return None, 'su anuncio tampoco dice el nombre'
    if not anuncio.get('autor_h') or anuncio['autor_h'] not in {huella_autor(h) for h in hs}:
        return None, 'el anuncio de esa hora es de otra cuenta'
    cargadas = _cargadas() if cargadas is None else cargadas
    import llaves_web as LW
    mios = {str(h.get('msg_id') or '') for h in hs} - {''}
    ya = next((ll for ll in cargadas if mios & {LW._id_mensaje(x) for x in ll.get('links') or ()}), None)
    if ya:
        return None, 'ya está cargada como #%s: su nombre no cambia' % ya.get('n')
    sv, fec = codigo_servidor(hs[0].get('guild'))[0], fecha_de(g)
    if LW._numeros(nuevo)[1]:
        otro = next((ll for ll in cargadas if ll.get('sv') == sv and ll.get('fecha') != fec
                     and LW.clave_nombre(ll.get('nombre')) == LW.clave_nombre(nuevo)), None)
        if otro:
            return None, '«%s» ya es el #%s (%s): el anuncio repite el número' % (nuevo, otro.get('n'), otro.get('fecha'))
    # ⚠️ con otros links: el de esta misma llave ya salió arriba (`ya`)
    mismo = next((ll for ll in cargadas if ll.get('sv') == sv and ll.get('fecha') == fec
                  and LW.clave_nombre(ll.get('nombre')) == LW.clave_nombre(nuevo)
                  and not mios & {LW._id_mensaje(x) for x in ll.get('links') or ()}), None)
    if mismo:
        return None, '«%s» ya es el #%s de ese mismo día: se juntarían' % (nuevo, mismo.get('n'))
    _otro = (de_anuncio or {}).get((nuevo, sv, fec))
    if _otro and _otro != str(anuncio.get('msg_id') or ''):
        return None, '«%s» ya es de otro anuncio ese día' % nuevo
    return nuevo, 'el título es una plantilla («%s»): el de su anuncio, de la misma cuenta' % str(nom).strip()


def nombre_con_titulo(g, nom, anuncios, tomados, conocidos, de_anuncio, cargadas=None):
    """El nombre de una llave CON título (no «(sin titulo)») por el anuncio de su misma cuenta: `(nombre, inferido, por
    qué)`, con `inferido` el registro que se guarda en `NOMBRES` (`None` si no se toma ningún anuncio). Las dos ramas
    de `main()` que antes vivían sueltas en el bucle:

    - 🔑 LA CUENTA NUEVA (12/10/2026: MORTAL KOMBAT MAPACHE CUP de Walker, «BRACKET DEL TORNEO»): el anuncio de la misma
      cuenta a esa hora la respalda aunque el título diga algo, y si el título es vacío o una plantilla lleva su nombre.
    - 🏷️ LA QUE YA PUBLICÓ LLAVES (punto 36, 19/11/2026: #470 «Inserte Nombre de la Compe», #596 «ORDEN DEL
      CHYPHER»): sólo si el título es una plantilla, y con las salvaguardas de `nombre_de_plantilla()`.

    🔴 POR QUÉ ES UNA FUNCIÓN (revisión del 20/11/2026): la rama de la cuenta conocida es la que arregla los eventos que
    vienen, y estando suelta en `main()` nada se ponía rojo si dejaba de correr —con `elif False and …` los dos
    self-checks seguían en verde—. Ahora el self-check la prueba con el #596 de verdad.

    Cambia `tomados` y `de_anuncio` como lo hacía el bucle, y marca `g['_ruta']` en la cuenta nueva. ⚠️ No a un 5 vidas
    (su nombre lo da `nombre_vidas()`), y la de la cuenta conocida tampoco a un pedazo suelto (`_chico`)."""
    hs = g.get('llaves') or []
    if nom == '(sin titulo)' or not hs or any(h.get('vidas') for h in hs):
        return nom, None, ''
    sv, fec = codigo_servidor(hs[0].get('guild'))[0], fecha_de(g)
    huellas = {huella_autor(h) for h in hs}
    if not any(huella_autor(h) in conocidos for h in hs):
        _a, _c = anuncio_de_llave(g, anuncios, tomados)
        if not (_a and _a.get('autor_h') and _a['autor_h'] in huellas):
            return nom, None, ''
        _aid = str(_a.get('msg_id') or '')
        # 🏷️ con las salvaguardas de `nombre_de_plantilla()` (punto 36, 19/11/2026): ni una ya cargada, ni el nombre
        # con número de otro evento
        _nv, _ = nombre_de_plantilla(g, nom, _a, cargadas=cargadas, de_anuncio=de_anuncio)
        if _nv:
            nom = _nv
            de_anuncio.setdefault((nom, sv, fec), _aid)
        tomados.add(_aid)
        # 🧭 y la fila lo dice, para el aviso de Logs de `procesar_entrada.rutas_raras()`
        g['_ruta'] = RUTA_CUENTA_NUEVA
        return nom, {'nombre': nom, 'anuncio': _aid, 'sv': sv, 'autor_h': _a['autor_h']}, \
            'su anuncio, de la misma cuenta: «%s»' % (_a.get('nombre') or '').strip()
    if hs[0].get('_chico') or not titulo_vacio(nom):
        return nom, None, ''
    _a, _c = anuncio_de_llave(g, anuncios, tomados)
    _nv, _pq = nombre_de_plantilla(g, nom, _a, cargadas=cargadas, de_anuncio=de_anuncio)
    if not _nv:
        return nom, None, ''
    _aid = str(_a.get('msg_id') or '')
    tomados.add(_aid)
    de_anuncio.setdefault((_nv, sv, fec), _aid)
    return _nv, {'nombre': _nv, 'anuncio': _aid, 'sv': sv, 'autor_h': _a['autor_h']}, _pq


def nombre_propio(g, nom, anuncio=None):
    """El nombre de una llave cuyo anuncio se llama igual que el de OTRO evento del mismo día y servidor: el del
    anuncio más lo que su primer renglón dice además —«CLASIFICATORIA 3 PRITTY FREE» con el anuncio «PRITTY FREE» da
    «PRITTY FREE CLASIFICATORIA 3»—; si ningún renglón lo nombra, el del anuncio con su hora: «PRITTY FREE 10:41 PM».

    ⚠️ EL RENGLÓN TIENE QUE NOMBRAR AL ANUNCIO, y puede decir «CLASIFICATORIA»: `titulo()` saltea los renglones con
    el nombre de una ronda (un `[ OCTAVOS ]` no es un título), y por eso esta llave no tenía título. Acá la ronda
    no estorba, porque lo que se busca es lo que el título agrega al nombre que ya se sabe."""
    x = _lo_que_agrega(g, nom)
    if x:
        return x
    ms = _ms_de((anuncio or {}).get('cuando')) if anuncio else None
    return ('%s %s' % (nom.strip(), _hora_et(ms)))[:60] if ms is not None else '%s (2)' % nom.strip()


def _lo_que_agrega(g, nom):
    """`nom` más lo que dice además el primer renglón que lo nombra («PRITTY FREE CLASIFICATORIA 3»), o `None`. Ver
    `nombre_propio()`.

    ⚠️ UN GUION NO ES LO QUE EL RENGLÓN AGREGA (18/11/2026). FRZ titula «- | IRLANDA FREESTYLE | -»: limpio queda
    «- IRLANDA FREESTYLE -», y los dos `-` —que `E.norm()` deja vacíos— no estaban en el nombre, así que contaban como
    palabras nuevas y el evento salía «- IRLANDA FREESTYLE - - -». Sólo cuenta lo que tiene letra o número."""
    pals = [E.norm(w) for w in nom.split() if E.norm(w)]
    for h in sorted(g.get('llaves') or [], key=lambda x: str(x.get('cuando') or '')):
        for l in (h.get('texto') or '').splitlines()[:6]:
            limpio = re.sub(r'<a?:\w+:\d+>|<@[&!]?\d+>', ' ', l)
            limpio = re.sub(r'[^\w\sÁÉÍÓÚÑáéíóúñ.\-]', ' ', limpio).replace('_', ' ')
            limpio = re.sub(r'\s+', ' ', limpio).strip()
            if not re.search(r'[^\W\d_]', limpio) or E.nombres_de_linea(l):
                continue
            palabras = limpio.split()
            claves = [E.norm(w) for w in palabras]
            if not pals or not all(p in claves for p in pals):
                continue
            resto = [w for w, k in zip(palabras, claves) if k and k not in pals]
            if resto:
                return ('%s %s' % (nom.strip(), ' '.join(resto)))[:60]
    return None


#: lo que acompaña a una ronda sin decir nada del evento: «OCTAVOS DE FINAL», «FASE DE FILTROS» (`renglon_de_ronda()`)
_RELLENO_RONDA = {'de', 'del', 'la', 'el', 'los', 'las', 'y', 'fase', 'ronda', 'etapa', 'a'}


def renglon_de_ronda(texto):
    """El renglón de arriba del título que `titulo()` saltea por nombrar una ronda pero que dice además de qué evento
    es —«CLASIFICATORIA DE RED BULL 2»—, limpio como el título; o `None`. «OCTAVOS DE FINAL» o `[ CUARTOS ]` no dicen
    nada más, y se mira sólo hasta el título: lo de abajo ya son las rondas.

    🔴 DDF, 14/11/2026: tres llaves «CLASIFICATORIA DE RED BULL #1», «#2» y «#3», y debajo de cada una el mismo
    lema, «EL CAMINO HACIA LA GLORIA COMIENZA AQUÍ». `titulo()` saltea el primer renglón —«CLASIFICATORIA» es una ronda,
    `E.RONDA`— y las tres se llamaban como el lema.

    ⚠️ NO PASA A SER EL TÍTULO, Y A PROPÓSITO. El nombre es un tercio de la identidad del evento —(nombre, servidor,
    fecha)— y cambiar `titulo()` renombra cada evento ya cargado que tenga un renglón así arriba: medido el 18/11 sobre
    el caché del lector (242 llaves), cambiaban sólo esas tres de DDF —y dos de la pre-temporada—, pero el caché cubre
    123 de los 294 eventos cargados y los otros no se pueden volver a mirar. Se usa sólo cuando hace falta un nombre
    nuevo: el de un evento que se llama igual que otro del mismo día (`nombre_de_choque()`)."""
    for l in (texto or '').splitlines()[:6]:
        limpio = _renglon_limpio(l)
        if len(limpio) < 3 or not re.search(r'[^\W\d_]', limpio) or TITULO_GENERICO.fullmatch(limpio):
            continue
        if E.nombres_de_linea(l):
            continue
        if not E.RONDA.search(limpio):
            return None
        resto = [w for w in E.RONDA.sub(' ', limpio).split()
                 if re.search(r'[^\W\d_]', w) and E.norm(w) and E.norm(w) not in _RELLENO_RONDA]
        if resto:
            return limpio[:60]
    return None


def anuncio_por_titulo(g, nom, anuncios=None):
    """El anuncio de una llave CON título: de los de su servidor que se llaman como ella (el criterio de
    `llaves_web.anuncio_de()`) y arrancan en la ventana de `anuncio_de_llave()`, el más cercano a su primera llave; o
    `None`.

    ⚠️ POR EL NOMBRE Y DESPUÉS POR LA HORA, NO AL REVÉS. `anuncio_de_llave()` es para la llave sin título y por eso mira
    sólo la hora, y con dos candidatos de la misma cuenta no elige: FRZ anunció tres «IRLANDA FREESTYLE» el 27/10/2026
    (2:32, 3:23 y 7:33 PM, los tres de cekohh) y cada llave tenía dos a esa hora. Acá el título ya dice cuál es el evento;
    la hora sólo separa las ediciones —cada llave salió de 2 a 4 minutos después de su anuncio—. Y sin el nombre, la
    llave de un evento podía llevarse el anuncio de otro publicado al lado."""
    import cuando as CU
    import llaves_web as LW
    hs = g.get('llaves') or []
    ts = [x for x in (_ms_de(h.get('cuando')) for h in hs if h.get('cuando')) if x is not None]
    if not ts or not (nom or '').strip():
        return None
    t0 = min(ts)
    sv = codigo_servidor(hs[0].get('guild'))[0]
    try:
        dia = datetime.date.fromisoformat(LW.fecha_iso(fecha_de(g)))
    except ValueError:
        return None
    mejor = None
    for a in (anuncios if anuncios is not None else _anuncios()):
        if a.get('servidor') != sv or not (a.get('nombre') or '').strip():
            continue
        ti = _ms_de(CU.momento(a) or a.get('cuando'))
        if ti is None or not ti - ANTES_MS <= t0 <= ti + DESPUES_MS:
            continue
        if LW.anuncio_de(nom, sv, dia, [a]) is None:
            continue
        if mejor is None or abs(t0 - ti) < mejor[0]:
            mejor = (abs(t0 - ti), a)
    return mejor[1] if mejor else None


def _final_de(h):
    """Los finalistas de la última final CON ganador de la llave, normalizados y ordenados (una tupla), o `None`. Se
    guarda en el hallazgo.

    ⚠️ CON `ids`: el campeón que la llave escribe con una mención («🏆 | Campeón: <@…>», IRLANDA FREESTYLE) sólo se
    resuelve así. Sin ellas `E.resolver()` deja la final sin ganador —es lo que hace `_final_jugada()`, que por eso no
    sirve acá: las tres de FRZ del 27/10 le daban «sin final»—."""
    if '_final_de' not in h:
        try:
            rs = E.resolver(h.get('texto') or '', ids=ids_de(h))
        except Exception:                                # noqa: BLE001
            rs = []
        fin = [r for r in rs or () if isinstance(r, (list, tuple)) and len(r) >= 3
               and E.ALIAS.get(str(r[0]).upper(), str(r[0]).upper()) == 'FINAL']
        h['_final_de'] = (tuple(sorted({E.norm(str(x)) for x in fin[-1][1]} - {''}))
                          if fin and fin[-1][2] else None)
    return h['_final_de']


def _final_grupo(g):
    """La final de un grupo: la de su llave más nueva que la tenga (`_final_de()`), o `None`."""
    for h in sorted(g.get('llaves') or [], key=lambda x: str(x.get('cuando') or ''), reverse=True):
        f = _final_de(h)
        if f:
            return f
    return None


def _hora_de(a):
    p = _ms_de((a or {}).get('cuando'))
    return _hora_et(p) if p is not None else '?'


def dos_eventos(a, b, nom, anuncios=None):
    """`(sí/no, por qué)`: ¿dos grupos que se llaman `nom`, del mismo servidor y día, son DOS eventos?

    1. CON ANUNCIO LAS DOS (`anuncio_por_titulo()`): son dos si son de dos anuncios, salvo que la gente de una esté toda
       en la otra —eso es una llave en dos mensajes: las rondas que siguen repiten a la gente de las primeras—.
    2. SIN ANUNCIO: son dos si cada una trae su propia final jugada, con otros finalistas. Una llave partida en dos
       mensajes trae la final en uno solo; una reposteada, la misma final; un sorteo rehecho, ninguna.

    ⚠️ Con un mismo anuncio, una: aunque traigan dos finales. Ante la duda se juntan, que es lo que pasaba siempre."""
    aa, ab = anuncio_por_titulo(a, nom, anuncios), anuncio_por_titulo(b, nom, anuncios)
    if aa and ab:
        if str(aa.get('msg_id') or '') == str(ab.get('msg_id') or ''):
            return False, 'el mismo anuncio'
        pa, pb = a.get('plantel') or set(), b.get('plantel') or set()
        if pa and pb and (pa <= pb or pb <= pa):
            return False, 'toda la gente de una está en la otra: una llave en dos mensajes'
        return True, 'de otro anuncio (el suyo, de las %s; el del otro, de las %s)' % (_hora_de(aa), _hora_de(ab))
    fa, fb = _final_grupo(a), _final_grupo(b)
    if fa and fb and set(fa) != set(fb):
        return True, 'con su propia final (%s, contra %s del otro)' % (' vs '.join(fa), ' vs '.join(fb))
    return False, 'ni dos anuncios ni dos finales distintas'


def _t0(g):
    ts = [x for x in (_ms_de(h.get('cuando')) for h in g.get('llaves') or [] if h.get('cuando')) if x is not None]
    return min(ts) if ts else 0


def nombre_de_choque(g, nom, anuncio=None, usados=()):
    """El nombre de un evento CON título que se llama igual que otro del mismo servidor y día (`choques_de_titulo()`):
    lo que su primer renglón agrega al título (`_lo_que_agrega()`, como `nombre_propio()`); si no, el renglón de arriba
    que nombra la ronda y el evento («CLASIFICATORIA DE RED BULL 2», `renglon_de_ronda()`); si no, el título con la hora
    de su anuncio o, sin anuncio, la de su primera llave («- IRLANDA FREESTYLE - 3:23 PM»). Nunca uno de `usados` (los
    nombres que ya tiene otro evento de ese día): ahí sigue al próximo, y al final un «(2)»."""
    hs = sorted(g.get('llaves') or [], key=lambda x: str(x.get('cuando') or ''))
    cands = []
    x = _lo_que_agrega(g, nom)
    if x:
        cands.append(x)
    r = next((r for r in (renglon_de_ronda(h.get('texto')) for h in hs) if r), None)
    if r and E.norm(r) != E.norm(nom):
        cands.append(r)
    ms = _ms_de((anuncio or {}).get('cuando')) if anuncio else None
    if ms is None and hs:
        ms = _ms_de(hs[0].get('cuando'))
    if ms is not None:
        cands.append(('%s %s' % (nom.strip(), _hora_et(ms)))[:60])
    ya = {E.norm(u) for u in usados}
    for c in cands:
        if E.norm(c) not in ya:
            return c
    base, k = (cands[-1] if cands else nom.strip()), 2
    while E.norm('%s (%d)' % (base, k)) in ya:
        k += 1
    return '%s (%d)' % (base, k)


def choques_de_titulo(grupos, guardados=None, anuncios=None, cargadas=None):
    """Los grupos CON título que se llaman igual que OTRO evento del mismo servidor y día, cada uno con el nombre que lo
    separa. Deja `g['_choque']` en el que cambia y `g['_choque_queda']` en el que se queda con el título
    (`{'nombre', 'de', 'anuncio', 'autor_h', 'sv', 'por'}`), y devuelve `[(antes, después, sv, fecha, por qué)]`.

    🔴 DOS EVENTOS CON EL MISMO TÍTULO EL MISMO DÍA SON DOS EVENTOS, TAMBIÉN CON TÍTULO (18/11/2026). La identidad de un
    evento es (nombre, servidor, fecha) —`sheet/procesar_entrada.agrupar()`—. FRZ jugó tres «- IRLANDA FREESTYLE -» el
    27/10, cada una con su anuncio y su final; `agrupar()` las separó bien —tres grupos, Jaccard 0,5, 0,13 y 0,07—, pero
    las tres salieron con el mismo nombre y cayeron en UN evento, el #533: Dynoco ganó dos y no cobró nada. La regla del
    06/10 («dos anuncios con el mismo nombre el mismo día son dos eventos», `nombre_propio()`) corría sólo para las
    llaves «(sin titulo)».

    ⚠️ CUÁL SE QUEDA CON EL TÍTULO: el que ya lo tiene guardado (`NOMBRES`); si ninguno, el que se publicó primero, que es
    el que una corrida anterior pudo cargar con ese nombre. Los demás cambian sólo si son otro evento que todos los que
    se quedan con él (`dos_eventos()`); si son el mismo que alguno, se le juntan, como siempre. Si el nombre nuevo ya es
    de otro grupo del día, se le junta si es el mismo evento y, si no, sigue al próximo (`nombre_de_choque()`).

    ⚠️ Y SE GUARDAN TODOS, el que se queda también: si una corrida lee la segunda sin la primera —un barrido dirigido—
    y la primera aparece después, la que ya tenía el título lo sigue teniendo.

    ⚠️ NO: las sin título (las nombra su anuncio, con la regla del 06/10), un pedazo `_chico` (una final sola no dice
    de qué evento es), los 5 vidas, ni un nombre ya guardado.

    🔴 Y LA QUE YA ESTÁ CARGADA CON ESE NOMBRE SE QUEDA CON ÉL, como la guardada (19/11/2026): su mensaje está en los
    `links` del evento (`cargada_de()`). «La primera» no siempre es ésa, y desde el #651 a una llave cargada no se le
    cambia el nombre (`nombre_de_la_cargada()`): si se la renombraba acá, el bucle la devolvía a su nombre y las dos
    quedaban otra vez en un evento, que es justo lo que esto arregla."""
    guardados = _nombres_guardados() if guardados is None else guardados
    anuncios = _anuncios() if anuncios is None else anuncios
    cargadas = _cargadas() if cargadas is None else cargadas
    por_clave, por_dia = collections.OrderedDict(), {}
    for g in grupos:
        hs = g.get('llaves') or []
        if not hs:
            continue
        sv, fec = codigo_servidor(hs[0].get('guild'))[0], fecha_de(g)
        _ya = next((guardados[str(h.get('msg_id'))] for h in hs if str(h.get('msg_id') or '') in guardados), None)
        if _ya:
            nom = _ya.get('nombre') or ''
        elif hs[0].get('_chico') or any(h.get('vidas') for h in hs):
            continue
        else:
            nom = nombre_de(g)
            if nom == '(sin titulo)':
                continue
        _cl = None if _ya else cargada_de(g, SIN_TITULO, sv, fec, cargadas)
        por_clave.setdefault((nom, sv, fec), []).append(
            (g, bool(_ya) or bool(_cl and E.norm(_cl.get('nombre')) == E.norm(nom))))
        por_dia.setdefault((sv, fec), {}).setdefault(nom, []).append(g)
    out = []
    for (nom, sv, fec), gs in por_clave.items():
        nuevos = sorted([g for g, ya in gs if not ya], key=_t0)
        if len(gs) < 2 or not nuevos:
            continue
        quedan = [g for g, ya in gs if ya]
        quedan_nuevos, cambian = [], []
        for g in nuevos:
            if not quedan:
                quedan.append(g)
                quedan_nuevos.append((g, 'es el primero de ese día'))
                continue
            motivos = [dos_eventos(g, q, nom, anuncios) for q in quedan]
            if not all(m[0] for m in motivos):
                quedan.append(g)
                quedan_nuevos.append((g, 'es el mismo evento que el que ya se llama así (%s)'
                                      % next(m[1] for m in motivos if not m[0])))
                continue
            a = anuncio_por_titulo(g, nom, anuncios)
            nuevo = nombre_de_choque(g, nom, a)
            del_dia = por_dia[(sv, fec)]
            if del_dia.get(nuevo) and all(dos_eventos(g, x, nom, anuncios)[0] for x in del_dia[nuevo]):
                nuevo = nombre_de_choque(g, nom, a, usados=list(del_dia))
            del_dia.setdefault(nuevo, []).append(g)
            por = '«%s» ya es de otro evento ese día, y éste es %s: queda «%s»' % (nom, motivos[0][1], nuevo)
            g['_choque'] = {'nombre': nuevo, 'de': nom, 'anuncio': str((a or {}).get('msg_id') or ''),
                            'autor_h': (a or {}).get('autor_h') or '', 'sv': sv, 'por': por}
            cambian.append(g)
            out.append((nom, nuevo, sv, fec, por))
        if cambian:
            for g, por in quedan_nuevos:
                a = anuncio_por_titulo(g, nom, anuncios)
                g['_choque_queda'] = {'nombre': nom, 'de': nom, 'anuncio': str((a or {}).get('msg_id') or ''),
                                      'autor_h': (a or {}).get('autor_h') or '', 'sv': sv,
                                      'por': 'se queda con «%s»: %s' % (nom, por)}
    return out


def _nombres_guardados(ruta=None):
    """`{msg_id de una llave: {'nombre', 'anuncio', 'sv', 'autor_h'}}`: ver `NOMBRES`."""
    try:
        with io.open(ruta or NOMBRES, encoding='utf-8') as f:
            return (json.load(f) or {}).get('llaves') or {}
    except (OSError, ValueError):
        return {}


#: el nombre que el lector le pone a la llave sin título y sin anuncio: es la marca, y un tercio de la identidad
SIN_TITULO = '(sin titulo)'


def _gente_lado(lado, k, alias=None):
    """Las PERSONAS de un lado, como las carga el lector, para comparar huellas (`_huella_grupo()`, `_huella_cargada()`).

    🔴 UN EQUIPO ESCRITO CON «Y» NO ERA NADIE DEL EVENTO CARGADO (revisión del frente, 20/11/2026). La huella comparaba
    el lado entero de la llave contra el ya resuelto del evento cargado: «ABRAHAM Y CHOP» daba 'abrahamychop' y el #602
    (DDS, 10/10, DUO STYLE 2 VS 2 EDICION 4) tiene «AbrahamH, Chop». Su propia llave contra su versión cargada daba
    parecido 0,00 y finales distintas, así que la llave reposteada (otro mensaje, el mismo texto) salía «(sin titulo)
    2:29 PM»: el evento otra vez, con otro número, 18 personas pagadas dos veces. Ahora cada lado se parte en personas
    por donde las parte el lector —«+», «,», «&», « y » y « -» (`_SEP_PARTES`, lo de `equipos.con_y()` y la pareja
    «okam🇨🇷 -sosa🇺🇾» de la FDS)—, sin el paréntesis del reemplazo («CRIZJ(REMPLAZO)»), sin los lugares vacíos
    («WALKOVER»), con la regla de su servidor (`akas_a_mano.json`: en DDS «CARLOS» es Carlosss) y como las cuenta el
    ranking (`k`). ⚠️ SÓLO PARA COMPARAR: partir un nombre con « y » de más acá no paga a nadie."""
    try:
        import equipos as EQ
        nadie = EQ.no_es_nadie
    except Exception:                                    # noqa: BLE001
        def nadie(x):
            return False
    out = set()
    for p in re.split(_SEP_PARTES, str(lado or ''))[::2]:
        p = re.sub(r'[(（][^)）]*[)）]?', '', p).strip()
        if not p or nadie(p):
            continue
        if alias:
            p = alias.get(E.norm(p), p)
        x = k(p)
        if x:
            out.add(x)
    return out


def _huella_grupo(g, k, alias=None):
    """`(gente, {final})` de un grupo, para `dos_sin_titulo()`: las personas de todos los lados de todas sus llaves y las
    de la final de la más nueva que la trae —CON o SIN ganador: las tres llaves incompletas de LKR del 10/11 no dicen el
    campeón, y su final es lo único que las separa del #601—, como las carga el lector (`_gente_lado()`)."""
    if '_huella_st' not in g:
        gente, final = set(), None
        for h in sorted(g.get('llaves') or [], key=lambda x: str(x.get('cuando') or '')):
            try:
                rs = E.resolver(h.get('texto') or '', ids=ids_de(h))
            except Exception:                            # noqa: BLE001
                rs = []
            for r in rs or ():
                if not isinstance(r, (list, tuple)) or len(r) < 2:
                    continue
                ks = set().union(*[_gente_lado(x, k, alias) for x in r[1] or ()]) if r[1] else set()
                gente |= ks
                if E.ALIAS.get(str(r[0]).upper(), str(r[0]).upper()) == 'FINAL' and len(ks) >= 2:
                    final = frozenset(ks)
        g['_huella_st'] = (gente, {final} if final else set())
    return g['_huella_st']


def _huella_cargada(ll, k, alias=None):
    """`(gente, {finales})` de un evento ya cargado (`datos/llaves_t1.json`), como `_huella_grupo()`. Las finales son un
    conjunto porque un evento mezclado —el #601 entre el 11 y el 16/11, con la llave de Erian y la de Adriagner— trae
    dos."""
    gente, finales = set(), set()
    for R in ll.get('rondas') or []:
        r = E.norm(R.get('r'))
        for b in R.get('b') or []:
            ks = set().union(*[_gente_lado(x, k, alias) for x in (b[0] if b else None) or ()]) if b and b[0] else set()
            gente |= ks
            if 'final' in r and 'semi' not in r and len(ks) >= 2:
                finales.add(frozenset(ks))
    return gente, finales


def _cargada_completa(ll):
    """¿El evento cargado `ll` tiene campeón (la tabla, o la final con ganador)? Para `dos_sin_titulo()`."""
    if any(len(t) > 1 and E.norm(t[1]) == E.norm('Campeón') for t in (ll or {}).get('tabla') or []):
        return True
    return any(len(b) > 1 and str(b[1] or '').strip() for R in (ll or {}).get('rondas') or []
               if 'final' in E.norm(R.get('r')) and 'semi' not in E.norm(R.get('r')) for b in R.get('b') or [])


def dos_sin_titulo(a, b, completo=False):
    """`(sí/no, por qué)`: ¿dos llaves «(sin titulo)» del mismo servidor y día son DOS eventos? Pura, sobre las huellas
    de `_huella_grupo()` / `_huella_cargada()`.

    Son dos sólo si las tres cosas: la gente no se parece como la de un mismo evento (`IGUAL`, el corte de `agrupar()`),
    la de una no está toda en la otra —una llave en dos mensajes: las rondas que siguen repiten a la gente de las
    primeras— y cada una trae su propia final, con otros finalistas —una reposteada trae la misma, y una partida en dos
    mensajes la trae en uno solo—. Ante la duda, una: es lo que pasaba siempre (`dos_eventos()`).

    ⚠️ LA MISMA FINAL ES LA MISMA GENTE, NO EL MISMO TEXTO (revisión del frente, 20/11/2026): las finales se comparan
    persona por persona y con el corte de `IGUAL` —«ABRAHAM + CHOP vs SOL + SADIK» y «AbrahamH, Chop vs Sadik, Sol»
    comparten tres de cinco—, no exactas.

    🔴 Y CONTRA UN EVENTO COMPLETO, AUNQUE A ESTA LE FALTE LA FINAL (`completo`: `b` es el evento cargado con campeón, o su
    llave). Una llave abandonada en semis el mismo día que el #601 compartía su clave porque no traía final; con un «Ganó
    X» de Dlx o R26 su campeón se guardaba en esa clave, y `con_campeon()` cargaba sus semis dentro del #601: se mezclaban
    como el #601 de la auditoría. Un evento completo no se continúa con gente nueva: es otra si la mayoría de su gente no
    está en el evento. ⚠️ La mayoría, y no «alguien nuevo»: un pedazo con un reemplazo sigue siendo el evento."""
    (ga, fa), (gb, fb) = a, b
    if ga and gb and (parecido(ga, gb) >= IGUAL or ga <= gb or gb <= ga):
        return False, 'la misma gente: es la misma llave'
    if fa and fb and not any(parecido(x, y) >= IGUAL for x in fa for y in fb):
        return True, 'otra llave, con su propia final (%s, contra %s)' % (
            ' vs '.join(sorted(next(iter(fa)))), ' vs '.join(sorted(next(iter(fb)))))
    if completo and fb and not fa and ga and len(ga & gb) * 2 < len(ga):
        return True, 'otra llave: el evento ya está completo, y %d de sus %d no están ahí' % (len(ga - gb), len(ga))
    return False, 'no trae su propia final'


def choques_sin_titulo(grupos, guardados=None, cargadas=None):
    """Las llaves «(sin titulo)» de un servidor y día que son OTRO evento que la que se queda con ese nombre, cada una con
    el suyo. Deja `g['_sin_titulo'] = {'nombre', 'sv', 'por'}` en las que cambian y devuelve `[(antes, después, sv,
    fecha, por qué)]`, como `choques_de_titulo()`.

    🔴 DOS LLAVES SIN TÍTULO DEL MISMO SERVIDOR Y DÍA SON DOS EVENTOS (auditoría de los lectores, 19/11/2026). La
    identidad de un evento es (nombre, servidor, fecha), y la llave sin título y sin anuncio se llama «(sin titulo)»:
    LKR tuvo el 10/11 cinco, `agrupar()` las separó bien y las cinco cayeron en el #601. La de Erian campeón (12:04 PM)
    entró primero; después se le sumó la de Adriagner (6:46 PM) y el #601 pagó las dos mezcladas, y el 17/11, cuando la
    de Erian salió de los 25 mensajes que se leen de su canal, quedó sólo la de Adriagner: 8 personas, 27.500 pts y 7
    duelos perdidos. Las otras tres —finales Letra vs Replik, Mecha vs 99 y SWEET P vs Rife, sin campeón— compartían UNA
    fila de Pendientes con el link de otra llave, y «No cuenta» ahí borraba el #601 entero (`decidir._decision_de_evento()`
    y `procesar_entrada.sacar_descartados()` van por esa clave). El 17/11 lo mismo con el #659.

    ⚠️ CUÁL SE QUEDA CON «(sin titulo)»: la llave cuyo mensaje ya está en los `links` del evento cargado con ese nombre
    (`datos/llaves_t1.json`); si esa llave no se leyó en esta corrida, lo que es el mismo evento que el cargado —una
    reposteada—; sin evento cargado, la primera del día. «La primera» sola no alcanza: la llave cargada del #601 hoy es
    la de Adriagner, la segunda, y renombrarla cargaría su evento otra vez con otro número. Las demás cambian sólo si
    son otro evento que todas las que se quedan (`dos_sin_titulo()`); si son el mismo que alguna, se le juntan.

    ⚠️ EL NOMBRE NUEVO, POR LA MISMA VÍA QUE `choques_de_titulo()` (`nombre_de_choque()`): el renglón de arriba que
    nombra la ronda y el evento si lo hay y, si no, la hora ET de su llave —«(sin titulo) 9:49 PM»—. Se guarda en
    `NOMBRES`, así la corrida que la lee sola sigue con él. La que se queda no se guarda: sigue buscando su anuncio como
    siempre.

    ⚠️ NO: un pedazo `_chico` (una final sola no dice de qué llave es), los 5 vidas, ni una llave con nombre guardado."""
    guardados = _nombres_guardados() if guardados is None else guardados
    cargadas = _cargadas() if cargadas is None else cargadas
    st = E.norm(SIN_TITULO)
    por_dia, todos = collections.OrderedDict(), {}
    for g in grupos:
        hs = g.get('llaves') or []
        if not hs:
            continue
        clave = (codigo_servidor(hs[0].get('guild'))[0], fecha_de(g))
        todos.setdefault(clave, []).append(g)
        if hs[0].get('_chico') or any(h.get('vidas') for h in hs):
            continue
        if any(str(h.get('msg_id') or '') in guardados for h in hs) or nombre_de(g) != SIN_TITULO:
            continue
        por_dia.setdefault(clave, []).append(g)
    out = []
    k = None
    alias_sv = None
    for (sv, fec), gs in por_dia.items():
        ll = next((x for x in cargadas if x.get('sv') == sv and x.get('fecha') == fec
                   and E.norm(x.get('nombre')) == st), None)
        if len(gs) < 2 and ll is None:
            continue
        k = k or _clave_rapero()
        if alias_sv is None:
            alias_sv = _otros_por_servidor()
        al = alias_sv.get(sv) or {}
        mids = {str(u).rstrip('/').rsplit('/', 1)[-1] for u in (ll or {}).get('links') or []}
        gs = sorted(gs, key=_t0)
        suyas = [g for g in gs if mids & {str(h.get('msg_id') or '') for h in g['llaves']}]
        # (la huella, qué es, y si es el evento cargado con campeón: contra eso, una sin final también es otra)
        completo = ll is not None and _cargada_completa(ll)
        if suyas:
            quedan = [(_huella_grupo(g, k, al), 'la llave del #%s' % ll.get('n'), completo) for g in suyas]
        elif ll is not None:
            quedan = [(_huella_cargada(ll, k, al), 'el #%s, ya cargado' % ll.get('n'), completo)]
        else:
            quedan = []
        # los nombres que ya tiene otro evento de ese día: el nuevo no puede ser uno de ésos
        usados = [x.get('nombre') or '' for x in cargadas if x.get('sv') == sv and x.get('fecha') == fec]
        usados += [nombre_de(g) for g in todos[(sv, fec)] if not any(h.get('vidas') for h in g['llaves'])]
        nuevos = []
        for g in gs:
            if any(g is x for x in suyas):
                continue
            hg = _huella_grupo(g, k, al)
            if not quedan:
                quedan.append((hg, 'la primera llave sin título de ese día', False))
                continue
            motivos = [dos_sin_titulo(hg, q, c) for q, _d, c in quedan]
            if not all(m[0] for m in motivos):
                quedan.append((hg, 'la misma que %s' % next(d for (q, d, _c), m in zip(quedan, motivos) if not m[0]),
                               False))
                continue
            nuevo = next((n for h2, n in nuevos if not dos_sin_titulo(hg, h2)[0]), None)
            if nuevo is None:
                nuevo = nombre_de_choque(g, SIN_TITULO, None, usados=usados)
                usados.append(nuevo)
                nuevos.append((hg, nuevo))
            por = '«%s» ya es de %s ese día, y ésta es %s: queda «%s»' % (SIN_TITULO, quedan[0][1], motivos[0][1], nuevo)
            g['_sin_titulo'] = {'nombre': nuevo, 'sv': sv, 'por': por}
            out.append((SIN_TITULO, nuevo, sv, fec, por))
    return out


def nombre_vidas(h, anuncios=None):
    """El nombre de un evento de vidas de #veredictos: el del anuncio de su
    servidor que arrancó cerca —de una hora antes a cinco después de la
    primera batalla, la misma ventana que la página (`llaveDeEvento()`)—.

    ⚠️ SIN ANUNCIO, CON LA HORA: «5 VIDAS 17:38». El nombre es un tercio de
    la identidad del evento —(nombre, servidor, fecha)—, y dos 5 vidas del
    mismo servidor el mismo día sin nombre serían UN evento.
    """
    import cuando as CU
    V = h['vidas']
    sv = codigo_servidor(h.get('guild'))[0]
    # la hora de la primera batalla, no la del primer mensaje de la tanda
    t0 = E._ms(V['batallas'][0][3]) if V.get('batallas') else int(V['pub'])
    mejor = None
    for a in (anuncios if anuncios is not None else _anuncios()):
        if a.get('servidor') != sv or not a.get('nombre'):
            continue
        ini = CU.momento(a)
        if not ini:
            continue
        try:
            ti = datetime.datetime.fromisoformat(ini).replace(
                tzinfo=datetime.timezone.utc).timestamp() * 1000
        except ValueError:
            continue
        if ti - ANTES_MS <= t0 <= ti + DESPUES_MS and (mejor is None or abs(t0 - ti) < mejor[0]):
            mejor = (abs(t0 - ti), a['nombre'].strip())
    if mejor:
        return mejor[1]
    hora = datetime.datetime.fromtimestamp(t0 / 1000.0, datetime.timezone.utc)
    try:
        from zoneinfo import ZoneInfo
        hora = hora.astimezone(ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        hora = hora.astimezone(datetime.timezone(datetime.timedelta(hours=-4)))
    return '%d VIDAS %s' % (V['vidas'], hora.strftime('%H:%M'))


def _bandera_al_final(nombre):
    """«🇦🇷 DELUXE» -> «DELUXE 🇦🇷»: como se escriben en el resto de la Liga.
    Sólo para mostrar: el padrón compara sin banderas."""
    m = re.match(r'^\s*((?:[\U0001F1E6-\U0001F1FF]{2}\s*)+)(.+?)\s*$', nombre or '')
    return ('%s %s' % (m.group(2), re.sub(r'\s+', '', m.group(1)))) if m \
        else str(nombre or '').strip()


def filas_vidas(h, ev, sv, fecha):
    """(filas, dudas, sabidas) de un evento de vidas de #veredictos.

    🔑 UNA FILA POR BATALLA Y EN EL ORDEN EN QUE SE PELEARON: el motor saca
    el lugar del orden en que cayeron (`motor.lugares_vidas()`), así que ese
    orden ES el dato. Por eso nada de `sin_repetir()`: en un 5 vidas la
    misma pareja se cruza varias veces, y eso no es una copia.

    🔑 LA BATALLA QUE QUEDÓ PAREJA EN EL TEXTO —un juez que vota con una
    imagen— se pregunta en ✅ Decidir (Dlx, 28/09/2026: «A y b»), una por
    batalla y con su número, porque la misma pareja puede empatar dos veces.
    Lo que se contesta entra EN SU LUGAR, no al final: al final correría
    quién cayó primero.

    ⚠️ La réplica empatada no se pregunta: la decide la de después, que es
    la misma pareja.
    """
    import decidir as DEC
    V = h['vidas']
    filas, dudas, sabidas = [], [], collections.Counter()
    for i, (lados, g, nota, _mid) in enumerate(V['batallas'], 1):
        a, b = [_bandera_al_final(x) for x in lados]
        gana = _bandera_al_final(g) if g else ''
        if not gana:
            if 'réplica' in (nota or ''):
                sabidas['%s: réplica empatada, la decide la de después' % V['ronda']] += 1
                continue
            cual = '%s, batalla %d' % (V['ronda'], i)
            dec = DEC.decision_batalla(DEC.detalle_batalla(ev, sv, fecha, cual, [a, b]))
            if dec is None:
                dudas.append((ev, cual, '%s vs %s' % (a, b),
                              ('quedó %s en el texto: un juez pudo votar con una imagen'
                               % nota.replace('votos ', '')) if nota else
                              'ningún juez votó con texto', [a, b]))
                continue
            # en un 5 vidas no hay ronda que cobrar: «nadie siguió» es como «no se jugó»
            if not dec or dec == DEC.NADIE:
                sabidas['%s: batalla que no se jugó (✅ Decidir)' % V['ronda']] += 1
                continue
            gana, nota = dec, 'ganador: ✅ Decidir'
        # ⚠️ EL NÚMERO DE BATALLA VA EN LA NOTA: es lo único que separa dos
        # revanchas con el mismo ganador, y la guarda contra duplicados de
        # `Entrada` la mira (ver `_clave()` en `main()`)
        filas.append({'evento': ev, 'servidor': sv, 'fecha': fecha, 'participantes': V['n'],
                      'ronda': V['ronda'], 'ladoA': gana,
                      'ladoB': b if E.norm(gana) == E.norm(a) else a,
                      'ganador': gana, 'notas': 'batalla %d%s' % (i, ' · ' + nota if nota else '')})
    return filas, dudas, sabidas


def resumen_vidas(filas, vidas):
    """«23 batallas · 5 raperos | Campeón: X | 2.º Y · 3.º Z…» para ✅ Decidir."""
    import motor
    grupos, avisos = motor.lugares_vidas(filas, vidas, lambda x: x)
    gente = {x for f in filas for x in (f['ladoA'], f['ladoB'])}
    lugares = []
    k = 1
    for gr in grupos:
        lugares.append('%s %s' % ('%d.º' % k if len(gr) == 1 else '%d.º-%d.º' % (k, k + len(gr) - 1),
                                  ' y '.join(gr)))
        k += len(gr)
    out = ['%d batallas · %d raperos' % (len(filas), len(gente))]
    if grupos and len(grupos[0]) == 1:
        out.append('Campeón: %s' % grupos[0][0])
    out.append(' · '.join(lugares[1:] if grupos and len(grupos[0]) == 1 else lugares))
    if avisos:
        out.append('⚠️ terminó con más de uno en pie: comparten el lugar')
    return ' | '.join(x for x in out if x)


def nombre_de(grupo):
    """UN nombre para todo el grupo. El más repetido; si empatan, el 1º.

    ⚠️ EL MÁS REPETIDO Y NO EL PRIMERO, aunque casi siempre den lo
    mismo. Cuando alguien reposta la llave, la copia suele ser idéntica
    y el original puede ser el que quedó a medias; contar deja ganar a
    la forma en que el evento se escribió de verdad, y no depende del
    orden en que Discord los devolvió — que cambia si se borra un
    mensaje.

    🔑 Un evento de vidas de #veredictos no tiene título: lleva el de su
    anuncio (`nombre_vidas()`).
    """
    vs = [h for h in grupo['llaves'] if h.get('vidas')]
    if vs:
        return nombre_vidas(vs[0])
    tits = [t for t in (titulo(h['texto']) for h in grupo['llaves']) if t]
    if not tits:
        return '(sin titulo)'
    return collections.Counter(tits).most_common(1)[0][0]


def fecha_de(grupo):
    """UNA fecha para todo el grupo: la del mensaje MÁS VIEJO.

    🔴 SIN ESTO EL ARREGLO DEL NOMBRE NO ALCANZA, y por poco. La clave
    de `procesar_entrada.numeros_por_evento()` es
    `(nombre, servidor, fecha)`: darle un nombre común al grupo y dejar
    que cada mensaje ponga **su** fecha vuelve a dar dos claves, o sea
    el mismo evento con dos números — exactamente lo que se estaba
    cerrando, mudado un campo a la derecha.

    ⚠️ LA MÁS VIEJA Y NO LA MÁS NUEVA. La repostada es una corrección
    que llega después, a veces días; el evento se jugó cuando se
    publicó la primera. Es la misma razón por la que `_ddmm()` usa
    `timestamp` y no `edited_timestamp`.

    🗑️ Y SI LA PRIMERA SE BORRÓ, LA DE ELLA (20/11/2026, RANKED 1 de FDS,
    #627): la que `fecha_de_la_borrada()` le dejó al grupo antes que nada
    de la corrida. Ver ahí.
    """
    if (grupo.get('_borrada') or {}).get('fecha'):
        return grupo['_borrada']['fecha']
    fs = [h.get('cuando') or '' for h in grupo['llaves']]
    fs = [f for f in fs if f]
    return _ddmm(min(fs)) if fs else ''


#: 🗑️ LA LLAVE BORRADA Y VUELTA A PUBLICAR (`fecha_de_la_borrada()`): hasta cuántos días antes del mensaje más viejo del
#: grupo pudo publicarse la que se borró, y cuántas parejas de la primera ronda tienen que ser las mismas —y también la
#: mitad de la ronda más chica—. RANKED 1 (FDS) se publicó el 10/11 a las 6:53 PM ET y volvió el 12/11 a las 7:35 PM:
#: dos días, con sus 6 octavos entre los 8 de la nueva. ⚠️ VARIAS PAREJAS A LA VEZ: una sola se repite entre eventos
#: —DIOS vs RAIZER está también en RANKED 2 (13/11) y DIOS vs OKAM en RAP SIN GROSERIAS #5 (12/11)—
BORRADA_DIAS = 3
BORRADA_PAREJAS = 3


def _id_de_link(link):
    """El ID del mensaje de un link de Discord (o el ID solo), o `''`."""
    m = re.search(r'(\d{15,22})/?$', str(link or '').strip())
    return m.group(1) if m else ''


def _ms_de_id(mid):
    """Cuándo se publicó un mensaje de Discord, en ms: lo trae su ID, como en `llaves_web.instante()`. O `None`."""
    i = int(_id_de_link(mid) or 0)
    return (i >> 22) + 1420070400000 if i > 0 else None


def _borradas_guardadas(ruta=None):
    """`{id del mensaje borrado: {'canal', 'sv', 'ronda', 'pares', 'fecha', 'de'}}`: las publicaciones borradas que el
    lector ya reconoció (`fecha_de_la_borrada()`), guardadas en `NOMBRES` (`borradas`) con `--aplicar`. Sin vencimiento:
    ver `publicaciones_conocidas()`."""
    try:
        with io.open(ruta or NOMBRES, encoding='utf-8') as f:
            return (json.load(f) or {}).get('borradas') or {}
    except (OSError, ValueError):
        return {}


def borradas_a_guardar(grupos, guardadas):
    """`{id del mensaje borrado: lo que se guarda}` de los grupos que `marcar_borradas()` marcó con una publicación borrada
    que no estaba guardada todavía. Pura. Ver `publicaciones_conocidas()`."""
    out = {}
    for g in grupos:
        b = g.get('_borrada') or {}
        for c in b.get('conocidas') or ():
            if c.get('id') and c['id'] not in guardadas:
                out[c['id']] = {'canal': c.get('canal') or '', 'sv': c.get('sv') or '', 'ronda': c.get('ronda') or '',
                                'pares': c.get('pares') or [], 'fecha': b.get('fecha') or '',
                                'de': sorted(str(h.get('msg_id')) for h in g.get('llaves') or [] if h.get('msg_id'))}
    return out


def publicaciones_conocidas(ver_llaves=None, releer=None, guardadas=None):
    """🗑️ `[{'id', 'canal', 'sv', 'ms', 'ronda', 'pares', 'de'}]`: los mensajes de llave que el repo recuerda aunque
    Discord ya no los devuelva, cada uno con su primera ronda (`_primera_ronda()`). Para `fecha_de_la_borrada()`.

    · Las llaves de #veredictos guardadas (`escuchar.vidas()`, `datos/veredictos.json`, `escuchar.VER_DIAS` días). En
      FDS el canal de las llaves también se lee como de veredictos, así que ahí queda cada versión de la llave del
      organizador: la de RANKED 1 del 10/11 (1569862472523980801) sigue guardada aunque Discord ya no la devuelve.
    · La cola de relectura (`releer_llaves.json`), con la primera ronda que guarda desde el 20/11/2026
      (`marcar_releer()`) y, en `antes`, la publicación borrada que esa llave ya tenía: así la fecha sigue mientras la
      nueva espera, aunque la vieja ya no esté ni en #veredictos. ⚠️ Las entradas de antes no traen parejas: no cuentan,
      y el nombre solo no alcanza (el título se reutiliza: ver el encabezado).
    · 🔴 Y LO QUE EL LECTOR YA RECONOCIÓ, guardado en `NOMBRES` (`borradas`, `_borradas_guardadas()`), SIN VENCIMIENTO
      (revisión del frente, 20/11/2026). Las dos de arriba se olvidan: #veredictos a los `escuchar.VER_DIAS` (21) días, y
      la cola sólo anota las llaves incompletas. Una llave que se queda sin cargar —con «No cuenta», esperando ✅ Decidir
      o retenida— pasaba al día 21 a leerse con su propia fecha, y las decisiones se guardan por nombre · servidor ·
      fecha: un «No cuenta» guardado como «RANKED 1 · FDS · 10/11» dejaba de verla y entraba «RANKED 1 · FDS · 12/11»,
      un evento nuevo que se pagaba. En FDS no es raro: en la lectura del 16/11 faltan 4 mensajes de llave de su canal
      en tres semanas, y tiene llaves que esperan semanas en ✅ Decidir. Es lo que `NOMBRES` ya hacía con el nombre."""
    out = []
    for x in ver_llaves or ():
        mid = str((x or {}).get('id') or '')
        r, p = _primera_ronda({'texto': (x or {}).get('texto') or ''})
        if mid and r and p:
            out.append({'id': mid, 'canal': str(x.get('canal') or ''), 'sv': codigo_servidor(x.get('g'))[0],
                        'ms': int(x.get('pub') or 0) or _ms_de_id(mid), 'ronda': r, 'pares': p, 'de': '#veredictos'})
    for k, v in (releer or {}).items():
        v = v or {}
        p = {frozenset(q) for q in v.get('pares') or () if len(set(q)) >= 2}
        if not v.get('ronda') or not p:
            continue
        for mid, canal in [(str(k), str(v.get('canal') or ''))] + [
                (m.group(2), m.group(1)) for m in (re.search(r'/channels/\d+/(\d+)/(\d+)', str(u))
                                                   for u in v.get('antes') or ()) if m]:
            out.append({'id': mid, 'canal': canal, 'sv': v.get('sv') or '', 'ms': _ms_de_id(mid), 'ronda': v['ronda'],
                        'pares': p, 'de': 'la cola de relectura'})
    for k, v in (guardadas or {}).items():
        v = v or {}
        p = {frozenset(q) for q in v.get('pares') or () if len(set(q)) >= 2}
        if v.get('ronda') and p:
            out.append({'id': str(k), 'canal': str(v.get('canal') or ''), 'sv': v.get('sv') or '', 'ms': _ms_de_id(k),
                        'ronda': v['ronda'], 'pares': p, 'de': 'lo guardado (nombres_llaves.json)'})
    return [c for c in out if c['ms']]


def fecha_de_la_borrada(g, conocidas, leidos, sv, nombres=(), cargadas=None):
    """🗑️ `{'fecha', 'links', 'por'}` (y `conocidas`, lo que se guarda) de un grupo cuya llave se publicó antes en un
    mensaje que esta lectura ya no trae; o `None`.

    🔴 RANKED 1 (FDS, auditoría de los lectores del 19/11/2026). La llave se publicó el 10/11 a las 6:53 PM ET y esa
    noche se votaron 11 batallas en #votaciones; después el organizador la borró y el 12/11 a las 7:35 PM la volvió a
    publicar completa, en otro mensaje. `fecha_de()` y `llaves_web.instantes()` sólo veían el que sigue en el canal, y
    el evento se cargó del 12/11 (#627). Medido con `rankings.agregar_temporada()` sobre `datos/t1_resultados.json`, con
    el instante del 10/11 cambia la Asistencia de esa semana —días distintos— de cuatro, y nada más: hoy CrisZJ cobra
    1.000 que no le tocan, y Crk, Mc arepa y Raizer no cobran los suyos (y la racha 🔥 de Dios dice 4/4 y no 3/3). Es lo
    que `nombres_nuevos` ya hacía con el nombre —«si la llave se reposteó y el mensaje viejo se borra, el nombre
    sigue»—, con la fecha: el mensaje viejo se recuerda (`publicaciones_conocidas()`), y la fecha y el primer link salen
    de él.

    ⚠️ ES ESTA LLAVE si es del mismo servidor y del MISMO CANAL que un mensaje del grupo, se publicó hasta
    `BORRADA_DIAS` días ANTES del más viejo del grupo y su primera ronda es la misma, con `BORRADA_PAREJAS` parejas
    iguales o más y la mitad de la más chica. ⚠️ Y ESTA LECTURA NO LO TRAE: si lo trae, `agrupar()` ya decidió —en el
    grupo, `fecha_de()` lo cuenta sola; en otro, es otro evento—. ⚠️ Lo de #votaciones NO: esas batallas también son
    del 10/11, pero el mensaje no es la llave y sigue ahí, en otro canal (1569865021301858345, con 4 de sus 7 octavos en
    la llave).

    🔴 Y SÓLO SI LA LLAVE TODAVÍA NO SE CARGÓ. La fecha es un tercio de la identidad
    (`procesar_entrada.numeros_por_evento()`): a una cargada, otra fecha la vuelve a cargar con otro número. Con un
    mensaje del grupo en los `links` de un evento cargado no se busca nada —el #627 se queda del 12/11: corregirlo es
    una pregunta para Dlx—, y tampoco con el mismo (nombre, servidor, fecha) de un cargado (`nombres`: el título y lo
    guardado en `NOMBRES`).
    ⚠️ PERO LA QUE YA SE CARGÓ CON LA FECHA DE LA BORRADA LA CONSERVA: el evento cargado tiene el link viejo y ese
    mensaje sigue sin estar. Sin esto, cuando #veredictos se olvida de la borrada (`escuchar.VER_DIAS`), la llave
    volvería a la fecha de su mensaje y entraría otra vez, y con el mismo nombre ni `ya_cargada()` la frena. ⚠️ Sólo si
    la fecha cambia: con la misma, los links se rehacen con lo que se lee, como siempre, y así es como se limpia un
    evento que juntó dos llaves —el #601 de LKR (10/11), cuyas otras llaves se publicaron antes que la suya—."""
    hs = [h for h in g.get('llaves') or [] if h.get('msg_id')]
    if not hs or any(h.get('vidas') or h.get('_chico') for h in hs):
        return None
    t0 = min((t for t in (_ms_de(h.get('cuando')) for h in hs) if t is not None), default=None)
    if t0 is None:
        return None
    propios = {str(h['msg_id']) for h in hs}
    leidos = set(leidos or ()) | propios
    cargadas = _cargadas() if cargadas is None else cargadas
    suya = _ddmm(_iso_de(t0))
    cls = [ll for ll in cargadas if propios & {_id_de_link(u) for u in ll.get('links') or []}]
    if cls:
        if len(cls) != 1 or not cls[0].get('fecha') or cls[0]['fecha'] == suya:
            return None
        viejos = sorted((t, u) for u in cls[0].get('links') or () for t in [_ms_de_id(u)]
                        if t is not None and t < t0 and _id_de_link(u) not in leidos)
        if not viejos:
            return None
        return {'fecha': cls[0]['fecha'], 'links': [u for _t, u in viejos],
                'por': 'ya está cargada como el #%s del %s, con una llave que esta lectura ya no trae: se queda esa fecha'
                       % (cls[0].get('n'), cls[0]['fecha'])}
    nn = {E.norm(n) for n in nombres or () if n and E.norm(n) != E.norm(SIN_TITULO)}
    if any(ll.get('sv') == sv and ll.get('fecha') == suya and E.norm(ll.get('nombre')) in nn for ll in cargadas):
        return None
    canales = {str(h.get('canal_id') or '') for h in hs} - {''}
    primeras = [(r, p) for r, p in map(_primera_ronda, hs) if r and p]
    cands = {}
    for c in conocidas or ():
        if (c.get('sv') != sv or c.get('canal') not in canales or c.get('id') in leidos
                or not t0 - BORRADA_DIAS * 86400000 <= int(c.get('ms') or 0) < t0):
            continue
        for r, p in primeras:
            n = len(p & c['pares'])
            if r == c['ronda'] and n >= BORRADA_PAREJAS and n >= 0.5 * min(len(p), len(c['pares'])):
                cands.setdefault(c['id'], (int(c['ms']), c, n, len(p)))
                break
    if not cands:
        return None
    orden = sorted(cands.values(), key=lambda x: x[0])
    ms, c, n, de = orden[0]
    gid = next((str(h['guild']) for h in hs if h.get('guild')), '')
    try:
        from zoneinfo import ZoneInfo
        t = datetime.datetime.fromtimestamp(ms / 1000.0, ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        t = datetime.datetime.fromtimestamp(ms / 1000.0, datetime.timezone(datetime.timedelta(hours=-5)))
    # ⚠️ «ESTA LECTURA YA NO LO TRAE», NO «SE BORRÓ» (revisión del frente, 20/11/2026): la regla no comprueba que el
    # mensaje se borró, sólo que esta lectura —los últimos 25 de cada canal, `escuchar.barrer()`— no lo trae. Hoy en FDS
    # es lo mismo (la ventana llega al 31/08 y faltan sólo los borrados), pero con el canal lleno una llave que sigue en
    # Discord sale de la ventana. En la lectura del 16/11 hay 223 pares de llaves de eventos distintos del mismo canal a
    # 3 días o menos, y ninguno pasa el criterio de parejas
    return {'fecha': _ddmm(_iso_de(ms)),
            'links': ['https://discord.com/channels/%s/%s/%s' % (gid, x[1]['canal'], x[1]['id']) for x in orden],
            # lo que se guarda en `NOMBRES` (`borradas_a_guardar()`): así la fecha no depende de que #veredictos o la
            # cola de relectura se acuerden
            'conocidas': [{'id': x[1]['id'], 'canal': x[1]['canal'], 'sv': sv, 'ronda': x[1]['ronda'],
                           'pares': sorted(sorted(q) for q in x[1]['pares'])} for x in orden],
            'por': 'se publicó el %s a las %s ET (%s) y esta lectura ya no lo trae: %d de %d parejas de %s iguales, de %s'
                   % (t.strftime('%d/%m'), t.strftime('%I:%M %p').lstrip('0'), c['id'], n, de, c['ronda'].lower(),
                      c['de'])}


def marcar_borradas(grupos, conocidas, leidos, guardados, cargadas=None):
    """🗑️ `[(nombre, sv, fecha de su mensaje, borrada)]`: los grupos cuya llave se publicó antes en un mensaje que esta
    lectura no trae (`fecha_de_la_borrada()`), con `g['_borrada']` puesto. Lo que `main()` hace antes que nada; los
    nombres que busca son el del grupo y lo guardado en `NOMBRES` (`guardados`) para sus mensajes.

    🔴 VIVÍA SUELTO EN `main()` (revisión del frente, 20/11/2026): sacar la llamada, o no copiar el nombre a la borrada,
    dejaba `--auto` en verde, y comparar_lector tampoco lo veía (el #627 está cargado y la regla no se activa)."""
    out = []
    for g in grupos:
        if not g.get('llaves'):
            continue
        sv = codigo_servidor(g['llaves'][0].get('guild'))[0]
        ns = [nombre_de(g)] + [(guardados.get(str(h.get('msg_id') or '')) or {}).get('nombre') for h in g['llaves']]
        b = fecha_de_la_borrada(g, conocidas, leidos, sv, ns, cargadas)
        if b:
            out.append((ns[0], sv, fecha_de(g), b))
            g['_borrada'] = b
    return out


def nombres_de_la_borrada(g, nombres_nuevos, guardados):
    """`{id del mensaje borrado: el nombre}`: el nombre que se guarda para el grupo, también para su publicación borrada
    —es su primer link (`links_del_grupo()`), y por ese mensaje el calendario cruza la llave con su anuncio
    (`llaves_web.cruzar()`) y `gente_evento` la encuentra—. Lo que ya está guardado igual no se repite. Pura."""
    if not g.get('_borrada'):
        return {}
    nb = next((nombres_nuevos.get(str(h.get('msg_id'))) or guardados.get(str(h.get('msg_id')))
               for h in g['llaves'] if str(h.get('msg_id') or '') in nombres_nuevos
               or str(h.get('msg_id') or '') in guardados), None)
    if not nb:
        return {}
    return {_id_de_link(u): nb for u in g['_borrada'].get('links') or ()
            if _id_de_link(u) and guardados.get(_id_de_link(u)) != nb}


def links_del_grupo(g):
    """Los links de la llave en Discord, del más viejo al más nuevo: los mensajes del grupo y, primero, la publicación
    borrada que es esta misma llave (`fecha_de_la_borrada()`). De ahí salen el instante del evento
    (`llaves_web.instantes()`, el más viejo) y el «Ver llave» del hub."""
    vivos = ['https://discord.com/channels/%s/%s/%s' % (h['guild'], h['canal_id'], h['msg_id'])
             for h in sorted(g['llaves'], key=lambda x: str(x.get('cuando') or ''))
             if h.get('guild') and h.get('canal_id') and h.get('msg_id')]
    return [u for u in (g.get('_borrada') or {}).get('links') or [] if u not in vivos] + vivos


def sin_repetir(filas):
    """Las filas del grupo sin la misma batalla dos veces.

    🔴 UNA LLAVE REPOSTADA TRAE LAS MISMAS BATALLAS OTRA VEZ. Ahora que
    las dos copias comparten nombre de evento, sus filas caen en el
    mismo número y `motor.py` contaría cada combate dos veces — o sea
    el doble de puntos, sin que nada falle.

    ⚠️ LA CLAVE ES (ronda, los dos lados), no la fila entera: el
    `ganador` puede diferir entre la copia a medias y la corregida, así
    que importa cuál gana — y gana **la repostada**. Comprobado el
    21/09/2026 en los dos canales: Discord devuelve los mensajes del
    más nuevo al más viejo, `agrupar()` conserva ese orden y
    `sin_repetir()` se queda con el primero. O sea que la corrección le
    gana al original, que es lo que se quiere. Si algún día se
    ordenara al revés, esta función empieza a preferir la versión
    vieja **sin fallar**.
    """
    vistas, out = set(), []
    for f in filas:
        k = (f['ronda'], f['ladoA'], f['ladoB'])
        k2 = (f['ronda'], f['ladoB'], f['ladoA'])
        if k in vistas or k2 in vistas:
            continue
        vistas.add(k)
        out.append(f)
    return out


#: horas sin publicar ni editar la llave para dar por TERMINADO un evento
#: que no dice quién ganó. Un evento dura una noche; la llave se va
#: completando mientras tanto, así que menos que esto es «en curso».
QUIETA_H = 12
#: lo mismo para un 5 vidas de #veredictos, que no se edita después: la
#: tanda se corta a los 45 min sin mensajes (`escuchar.TANDA_MIN`)
VIDAS_CERRADO_H = 0.75


#: 📢 la llave que el organizador PAUSÓ —«se me fue la luz, podemos reanudar con la compe mañana» (GALLOS DEL UNDER
#: AMATEUR I, Snake Rap, 07/10/2026)— queda quieta toda la noche sin estar abandonada: espera esto antes de ir a
#: Pendientes. Las mismas 36 h que el vigía guarda esos avisos (`estados` de `/avisos/vivo`)
PAUSADA_H = 36
VIGIA = 'https://liga-global-bot.liga-global-ul.workers.dev'
_ESTADOS = [None]


def estados_vigia():
    """Lo que el vigía vio que los organizadores avisaron DESPUÉS del anuncio —cancelado, en pausa, atrasado—:
    `estados` de `/avisos/vivo` (ver `anotarEstado()` de bot/avisos.js). Sin red, nada: vale la regla de siempre."""
    if _ESTADOS[0] is None:
        try:
            import requests
            _ESTADOS[0] = requests.get(VIGIA + '/avisos/vivo', timeout=15).json().get('estados') or []
        except Exception:                                # noqa: BLE001
            _ESTADOS[0] = []
    return _ESTADOS[0]


def _momentos(grupo):
    """Cuándo se publicó y se editó cada mensaje de esta llave, en milisegundos."""
    ts = []
    for h in grupo['llaves']:
        for k in ('cuando', 'editado'):
            t = str(h.get(k) or '').strip()
            try:
                t = datetime.datetime.fromisoformat(t.replace('Z', '+00:00')) if t else None
            except ValueError:
                t = None
            if t is not None:
                ts.append((t if t.tzinfo else t.replace(tzinfo=datetime.timezone.utc)).timestamp() * 1000)
    return ts


#: 📢 las llaves que el organizador canceló antes de terminarlas, con su aviso: `{'nombre · sv · fecha': {texto, pub}}`. El
#: vigía guarda los avisos 36 h y una pregunta de ✅ Decidir puede tardar más: sin esto, la llave retenida se sumaría sola
CANCELADAS = os.path.join(BASE, 'datos', 'llaves_canceladas.json')
_CANCELADAS = [None, False]


def _canceladas():
    if _CANCELADAS[0] is None:
        try:
            with io.open(CANCELADAS, encoding='utf-8') as f:
                _CANCELADAS[0] = (json.load(f) or {}).get('llaves') or {}
        except (OSError, ValueError):
            _CANCELADAS[0] = {}
    return _CANCELADAS[0]


def guardar_canceladas():
    """Las canceladas nuevas de esta corrida, a su archivo (`bot/ci/guardar.sh` lo commitea)."""
    if not _CANCELADAS[1]:
        return
    with io.open(CANCELADAS, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': ['Las llaves que el organizador canceló antes de terminarlas (`llaves_a_entrada.cancelada()`): no '
                              'suman hasta que Dlx diga «Sí cuenta» en ✅ Decidir. El vigía olvida el aviso a las 36 h; esto no.'],
                   'llaves': _CANCELADAS[0]}, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    _CANCELADAS[1] = False


def cancelada(g, nom, sv, fec, anuncios, estados=None):
    """📢 El aviso `{texto, pub}` de que esta llave se canceló antes de terminarla, o `None`.

    🔴 LA #567 (GALACTICOS DEL FREESTYLE VOL.16, DDF, 05/11/2026). El organizador publicó la llave a las 11:25 AM ET, escribió
    «@everyone Compe cancelada» a las 11:36 y a las 11:38 la editó poniéndose de campeón, de broma. El vigía SÍ leyó el aviso
    (`estados` de `/avisos/vivo`, con su anuncio) y nadie le preguntó: el ciclo vio una llave completa y la cargó, y la
    rectificación la tuvo que pedir Trelok, que ni estaba en la llave. Dlx: «dale».

    ⚠️ EL AVISO TIENE QUE CAER ENTRE LA LLAVE PUBLICADA Y LO ÚLTIMO QUE SE HIZO CON ELLA. Antes de publicarla, lo cancelado
    es otra edición, y ésta es la que se volvió a armar. Después de terminarla, el aviso habla de otra cosa: el vigía le
    cuelga al mensaje el último anuncio del servidor si no nombra a ninguno.
    ⚠️ Y SU ANUNCIO TIENE QUE SER EL DE ESTA LLAVE, por el nombre o por la misma cuenta: un servidor corre varios eventos a la
    vez, y que se cancele uno no dice nada del otro.
    ⚠️ RETIENE, NO DESCARTA: si se jugó igual («cancelada» y media hora después «volvimos»), un «Sí cuenta» y entra."""
    k = '%s · %s · %s' % (nom, sv, fec)
    if k in _canceladas():
        return _canceladas()[k]
    ts = _momentos(g)
    if not ts:
        return None
    import llaves_web as LW
    por_id = {str(a.get('msg_id') or ''): a for a in anuncios or ()}
    huellas = {huella_autor(h) for h in g['llaves']} - {None, ''}
    try:
        dia = datetime.date.fromisoformat(LW.fecha_iso(fec))
    except ValueError:
        dia = None
    for e in (estados_vigia() if estados is None else estados):
        if e.get('tipo') != 'cancelado' or e.get('sv') != sv or not min(ts) <= int(e.get('pub') or 0) <= max(ts):
            continue
        a = por_id.get(str(e.get('evento') or ''))
        if a and (LW.anunciado(nom, sv, dia, [a]) or a.get('autor_h') in huellas):
            _canceladas()[k] = {'texto': str(e.get('texto') or '')[:200], 'pub': int(e['pub'])}
            _CANCELADAS[1] = True
            return _canceladas()[k]
    return None


def _prueba_cancelada():
    """El caso de la #567 y los que no lo son, sin tocar el archivo."""
    antes = _CANCELADAS[:]
    _CANCELADAS[:] = [{}, False]
    try:
        g = {'llaves': [{'cuando': '2026-11-05T16:25:11+00:00', 'editado': '2026-11-05T16:38:49+00:00', 'autor_id': '1'}]}
        an = [{'msg_id': '9', 'nombre': 'GALACTICOS VOL.16', 'servidor': 'DDF', 'cuando': '2026-11-05T16:24:20'},
              {'msg_id': '8', 'nombre': 'OTRA COPA', 'servidor': 'DDF', 'cuando': '2026-11-05T16:00:00', 'autor_h': 'otra'}]
        e = lambda **k: [dict({'tipo': 'cancelado', 'sv': 'DDF', 'pub': 1793896584000, 'evento': '9', 'texto': '@everyone Compe cancelada'}, **k)]
        no = lambda **k: cancelada(g, 'GALACTICOS VOL.16', 'DDF', '05/11', an, e(**k)) is None
        si = cancelada(g, 'GALACTICOS VOL.16', 'DDF', '05/11', an, e())
        bien = bool(si) and 'Compe cancelada' in motivo_cancelada(si) and '@everyone' not in motivo_cancelada(si) and '11:36 AM ET' in motivo_cancelada(si)
        # queda guardada: el vigía se olvida a las 36 h y sigue retenida
        bien = bien and cancelada(g, 'GALACTICOS VOL.16', 'DDF', '05/11', an, []) == si and _CANCELADAS[1]
        _CANCELADAS[:] = [{}, False]
        bien = bien and no(sv='FFA') and no(evento='8') and no(tipo='pausado') and no(pub=1793896584000 - 3600 * 1000) and no(pub=1793896584000 + 3600 * 1000) and not _CANCELADAS[1]
        return bien
    finally:
        _CANCELADAS[:] = antes


def motivo_cancelada(c):
    """La pregunta de ✅ Decidir, con lo que el organizador escribió y a qué hora."""
    texto = re.sub(r'\s+', ' ', re.sub(r'@(?:everyone|here)|<@[!&]?\d+>', ' ', str(c.get('texto') or ''))).strip()[:90]
    from zoneinfo import ZoneInfo
    t = datetime.datetime.fromtimestamp(int(c.get('pub') or 0) / 1000, ZoneInfo('America/New_York'))
    return ('el organizador avisó «%s» el %s a las %s ET y la llave se terminó después. Si se jugó igual, «Sí cuenta»'
            % (texto, t.strftime('%d/%m'), t.strftime('%I:%M %p').lstrip('0')))


def pausada(grupo, sv, estados=None):
    """¿El organizador avisó que esta llave sigue otro día? Un aviso «en pausa» de ESE servidor, publicado desde una
    hora antes de la llave hasta 24 h después de lo último que se hizo con ella."""
    ts = _momentos(grupo)
    if not ts:
        return False
    ini, fin = min(ts) - 3600 * 1000, max(ts) + 24 * 3600 * 1000
    return any(e.get('sv') == sv and e.get('tipo') == 'pausado' and ini <= int(e.get('pub') or 0) <= fin
               for e in (estados_vigia() if estados is None else estados))


#: los eventos ya cargados (`datos/llaves_t1.json`), para `ya_cargada()`
_CARGADAS = [None]
#: «es el mismo evento»: casi todas sus batallas, y desde tres
YA_PARTE, YA_MIN = 0.8, 3


def ya_cargada(nom, sv, fec, filas, cargadas=None, eventos=None):
    """El número del evento YA CARGADO, con otro nombre, que tiene casi todas las batallas de éste; o None.

    🔴 EL FFA WORLD CUP DEL 27/09 CONTÓ DOS VECES (#366 y #409), y lo destapó Molusco (Dlx, 07/10/2026: *«me dijo
    que me fije si algo está mal»*). La llave vino en dos mensajes —filtros y octavos; media hora después, de cuartos a
    la final— y se cargó entera como #366. El 06/10 una corrida leyó el segundo sin el primero, sin título, y lo cargó
    como «(sin titulo)»: OTRO evento, porque la identidad es (nombre, servidor, fecha). Oasis, Snow, Eze, Molusco,
    Maticerna, SOL, dxg y yinn cobraron dos veces, y sus duelos de cuartos para arriba también.

    Es la forma de la PRITTY FREE (#417) y del #420/#421: un evento ya cargado vuelve con otro nombre. Por el nombre no
    se ve; por las BATALLAS sí —las mismas, del mismo servidor y del mismo día o el siguiente (la final pasada la
    medianoche)—, con los nombres como los cuenta el ranking (`rankings.canon()`: FULLY es Oasis). ⚠️ Desde `YA_MIN`
    batallas: dos cruces iguales pueden ser casualidad, y la gente de FFA se cruza seguido.

    👯 Y EL MISMO NOMBRE ESCRITO DISTINTO TAMBIÉN ES OTRO NÚMERO (01/12/2026). Un evento con el mismo nombre se salteaba
    acá —«es el mismo, se está releyendo»—, pero el número sale del nombre TAL CUAL (`procesar_entrada.
    numeros_por_evento()`), y `norm()` no ve ni los «__» ni las mayúsculas: el pedazo repostado de «__ DESGRACIAS EN
    TOKYO VOL 33 PANDILLAS __» (#675, semis y final) entró como «DESGRACIAS EN TOKYO VOL 33 PANDILLAS», el #730, y doce
    personas cobraron dos veces la semi y la final; «qcyo rapeen 12» (#680) es el «QCYO RAPEEN 12» (#593). Con
    `eventos` (`(nombre, sv, fecha) -> número` de `Eventos Procesados`) el de nombre igual se saltea sólo si ES ese
    número; si este nombre daría otro, es un duplicado como cualquiera.
    """
    cargadas = _cargadas() if cargadas is None else cargadas
    eventos = _eventos_cargados() if eventos is None else eventos
    k = _clave_rapero()
    mias = {frozenset((k(f.get('ladoA')), k(f.get('ladoB')))) for f in filas
            if k(f.get('ladoA')) and k(f.get('ladoB')) and k(f.get('ladoA')) != k(f.get('ladoB'))}
    d0 = _dia_de(fec)
    if len(mias) < YA_MIN or d0 is None:
        return None
    for ll in cargadas:
        d1 = _dia_de(ll.get('fecha'))
        if ll.get('sv') != sv or d1 is None or abs((d1 - d0).days) > 1:
            continue
        # ⚠️ sin `Eventos Procesados` a mano, como antes: el del mismo nombre es el mismo
        if E.norm(ll.get('nombre')) == E.norm(nom) and (not eventos or str(eventos.get((nom, sv, fec))) == str(ll.get('n'))):
            continue
        if len(mias & _pares_de(ll, k)) >= YA_PARTE * len(mias):
            return ll.get('n')
    return None


_EVENTOS_CARGADOS = [None]


def _eventos_cargados():
    """`{(nombre tal cual, servidor, fecha): número}` de `Eventos Procesados` (`datos/<temporada>_eventos.json`), leído
    una vez; `{}` si no está. Para `ya_cargada()`: el número de un evento sale de su nombre TAL CUAL."""
    if _EVENTOS_CARGADOS[0] is None:
        try:
            with io.open(os.path.join(BASE, 'datos', '%s_eventos.json' % TEMP.ACTUAL), encoding='utf-8') as f:
                fs = (json.load(f) or {}).get('filas') or []
            _EVENTOS_CARGADOS[0] = {(str(x[1]), str(x[2]), str(x[3])): x[0] for x in fs if len(x) >= 4}
        except (OSError, ValueError, AttributeError):
            _EVENTOS_CARGADOS[0] = {}
    return _EVENTOS_CARGADOS[0]
def cargada_de(g, nom, sv, fec, cargadas=None):
    """El evento YA CARGADO (`datos/llaves_t1.json`) que es este grupo, o None.

    ⚠️ POR EL MENSAJE DE LA LLAVE, que es lo que no cambia: los `links` que guardó el evento contra los mensajes del
    grupo. Si ninguno, por (nombre, servidor, fecha) cuando es UNO solo y no es «(sin titulo)» —el 10/11 LKR tuvo cinco
    llaves sin título, y la de una no es la de otra—. Dos eventos con el mismo mensaje: ninguno, que no se elige."""
    cargadas = _cargadas() if cargadas is None else cargadas
    mids = {str(h.get('msg_id') or '') for h in g.get('llaves') or []} - {''}
    xs = [ll for ll in cargadas if ll.get('sv') == sv
          and mids & {str(u).rstrip('/').rsplit('/', 1)[-1] for u in ll.get('links') or []}]
    if xs:
        return xs[0] if len(xs) == 1 else None
    if E.norm(nom) == E.norm('(sin titulo)'):
        return None
    xs = [ll for ll in cargadas if ll.get('sv') == sv and ll.get('fecha') == fec and E.norm(ll.get('nombre')) == E.norm(nom)]
    return xs[0] if len(xs) == 1 else None


def conservar_nombre_cargado(g, nom, inferido, por_hora, fec, ya, nombres_nuevos, cargadas=None):
    """`(nombre, inferido, por_hora)` del grupo después de `nombre_de_la_cargada()`, como lo aplica `main()`: al final de
    todos los caminos que escriben en `NOMBRES`, si el grupo ya tenía nombre guardado (`ya`) o uno de esos caminos le
    acaba de dejar uno (`nombres_nuevos`). Si no cambia nada, lo mismo que entró.

    🔴 VIVÍA SUELTO EN `main()` Y NINGÚN CASO LO MIRABA (revisión del frente, 20/11/2026): con el bloque apagado
    (`if _nc and False`), `llaves_a_entrada.py --auto` seguía en 0 rojos, porque el caso del #651 llamaba a la función
    directo. Ahora el self-check prueba ESTO con el grupo del #651 y lo guardado como RED BULL INTERNACIONAL."""
    # 🥊 Y SI AHORA NO TIENE TÍTULO (22/12/2026): «BATALLA 1» y «Crisz vsMi lidel» eran el primer cruce, no el nombre
    # (`TITULO_GENERICO`, `escuchar.VS_LETRA`), y el #814 y el #818 se cargaron así. Sin esto la misma llave volvía como
    # «(sin titulo)», otro evento, y con una batalla de más `ya_cargada()` tampoco la reconocía: se pagaba dos veces
    if not g.get('llaves') or not (ya or str(nom or '').startswith(SIN_TITULO)
                                   or any(str(h.get('msg_id') or '') in nombres_nuevos for h in g['llaves'])):
        return nom, inferido, por_hora
    nc = nombre_de_la_cargada(g, nom, inferido, codigo_servidor(g['llaves'][0].get('guild'))[0], fec, nombres_nuevos,
                              cargadas)
    if not nc:
        return nom, inferido, por_hora
    return nc[0], nc[1], (por_hora + ' · ' if por_hora else '') + nc[2]


def nombre_de_la_cargada(g, nom, inferido, sv, fec, nombres_nuevos, cargadas=None):
    """🔴 `(nombre, inferido, por qué)` de un grupo cuya llave YA ESTÁ CARGADA con OTRO nombre: el del evento cargado,
    que queda escrito en `nombres_nuevos` para cada mensaje del grupo, con el anuncio que ya tenía; o `None`.

    A UNA LLAVE YA CARGADA NO SE LE CAMBIA EL NOMBRE (07/10/2026, la PRITTY FREE: el #412 entró otra vez como #417 por
    un nombre cambiado). El nombre es un tercio de la identidad del evento —(nombre, servidor, fecha)—: con otro, la
    llave se lee como otro evento. `ya_cargada()` frena que se pague dos veces, pero no que se lea mal.

    🔴 #651 (DDF, 15/11/2026, auditoría de los lectores del 19/11): se cargó «(sin titulo)» —dos anuncios a esa hora,
    ver `anuncio_de_llave()`— y el 18/11 a las 4:03 PM ET el ciclo le escribió «RED BULL INTERNACIONAL» en `NOMBRES`
    (4d4e6221e), cuando el afiche que empataba salió de `datos/anuncios.json`. Desde entonces la llave se leía con otro
    nombre: la respuesta del organizador (Walker campeón, guardada con la clave del «(sin titulo)») ya no le caía, la
    final volvía sin ganador y nació la #34 de ✅ Decidir, un «Bracket incompleto» de un evento ya pagado a 16 personas.

    ⚠️ POR EL MENSAJE DE LA LLAVE (`cargada_de()` sin nombre): los `links` del evento cargado, que es lo que no cambia.
    Ni por el nombre ni por las batallas: eso es `ya_cargada()`. ⚠️ CON EL ANUNCIO QUE YA TENÍA: el calendario cruza
    por ese id (`llaves_web.cruzar()`) y `gente_evento` lo lee —es lo que se hizo a mano con la #624 en la 6.22—.
    ⚠️ LA MISMA FORMA NO ES OTRO NOMBRE: el #470 se cargó «Inserte Nombre de la Compe» y su mensaje dice
    «__ Inserte Nombre de la Compe __» (`E.norm()` los iguala). ⚠️ Y UN EVENTO MEZCLADO SE SIGUE PUDIENDO PARTIR: la
    llave del link se queda con el nombre y las otras llevan el suyo, como el #533 de IRLANDA (6e857397f) y
    `choques_de_titulo()` / `choques_sin_titulo()`; lo que ya no pasa es que la del link cambie de identidad sola. Y
    en el recálculo, lo que se relee por número no está cargado (`herramientas/recalcular_t1.py` lo saca de
    `_CARGADAS`): ahí un nombre se puede cambiar a propósito."""
    cl = cargada_de(g, SIN_TITULO, sv, fec, cargadas)
    if not cl or not (cl.get('nombre') or '').strip() or E.norm(cl.get('nombre')) == E.norm(nom):
        return None
    viejo = cl['nombre']
    # el anuncio, de lo que se iba a guardar —el `inferido` de una sin título es el anuncio mismo, sin `anuncio`— o de
    # lo ya guardado
    ya = next((nombres_nuevos[str(h.get('msg_id'))] for h in g.get('llaves') or []
               if str(h.get('msg_id') or '') in nombres_nuevos), None) or inferido or {}
    inf = {'nombre': viejo, 'anuncio': str(ya.get('anuncio') or ''), 'sv': sv, 'autor_h': ya.get('autor_h') or ''}
    for h in g.get('llaves') or []:
        if h.get('msg_id'):
            nombres_nuevos[str(h['msg_id'])] = inf
    return viejo, inf, 'ya está cargada como el #%s «%s»: no se le cambia el nombre (iba a ser «%s»)' % (
        cl.get('n'), viejo, nom)


def de_veredicto_cargado(d_grupo, cargada, k=None, vigente=None):
    """⚖️ `[(duda, ganador)]`: las batallas sin ganador de esta lectura que el EVENTO CARGADO ya tiene ganadas por
    #veredictos. `ganador` es el lado de la duda, como lo escribe esta lectura. Pura con `k` (`_clave_rapero()`).

    🔴 EL VEREDICTO VENCE Y EL EVENTO NO (19/11/2026). La batalla de #veredictos se guarda `escuchar.VER_BAT_DIAS` (7
    días) y la llave se sigue leyendo semanas. A los 7 días la final que sólo decía #veredictos volvía sin ganador: el
    evento —ya cargado, con su campeón en `Resultados`— pasaba a «sin campeón», iba como «Bracket incompleto» falso,
    sus dudas dejaban de salir y entraba a la cola de relectura para siempre. En el #597 RED BULL COLOMBIA (LKR, 09/11)
    «Majiztral 🆚 RICARD» se cerró en esa misma corrida (`pendientes._resuelto_ya()`) y Majiztral sigue con 0. En la
    cola de relectura, el 19/11 a las 10 PM ET: el #526 llevaba 888 corridas, el #557 407, el #594 139 y el #597 128. Lo
    que el veredicto dijo ya está escrito en el evento cargado («ganador según #veredictos»): de ahí vuelve, con la
    misma nota, así cargarlo otra vez no cambia nada.

    ⚠️ SÓLO LO QUE DECIDIÓ #VEREDICTOS. Otra batalla ganada en el evento cargado y sin ganador en la lectura es otra
    cosa —una copia de la llave con los nombres crudos, la R4 de ✅ Decidir—. Y sólo si los lados son los mismos, uno a
    uno, por cómo los cuenta el ranking («RICARD» es Richard): si no se sabe cuál es el ganador, no vuelve.

    🔴 Y SÓLO SI DE VERDAD VENCIÓ (revisión del frente, 20/11/2026). `escuchar.ganador_por_veredicto()` devuelve `None`
    también a propósito: cuando hay dos veredictos de la misma pareja con ganadores distintos —una revancha, una
    corrección—. Si el segundo llega después de cargado el evento, esto volvía a poner sin avisar el primer ganador en vez
    de preguntarle a Dlx. Hoy no pasa, pero en la memoria de veredictos hay cuatro parejas así en LKR (snx/player,
    caliz/player, last/caliz y caliz/hedorah). `vigente(lados)` dice si queda algún veredicto de esa pareja en la memoria
    (`veredicto_vigente()`): entonces la duda es de verdad, y se queda."""
    k = k or _clave_rapero()
    try:
        import decidir as DEC
        rc = DEC.ronda_canon
    except Exception:                                    # noqa: BLE001
        def rc(r):
            return E.norm(r)
    out = []
    for d in d_grupo or ():
        if len(d) < 5 or len(d[4] or ()) < 2:
            continue
        q = [k(x) for x in d[4]]
        if '' in q or len(set(q)) != len(q):
            continue
        if vigente is not None and vigente(list(d[4])):
            continue
        for R in (cargada or {}).get('rondas') or []:
            if rc(R.get('r')) != rc(d[1]):
                continue
            for b in R.get('b') or []:
                if (len(b) < 3 or 'veredictos' not in str(b[2] or '').lower() or not str(b[1] or '').strip()
                        or sorted(k(x) for x in b[0] or []) != sorted(q)):
                    continue
                gan = [x for x in d[4] if k(x) == k(b[1])]
                if len(gan) == 1 and not any(o is d for o, _g in out):
                    out.append((d, gan[0]))
    return out


def pregunta_retenida(motivo, clave, link_de, link=''):
    """El «Posible match» del «Evento dudoso» de una llave retenida: el motivo y el link de SU grupo (`link`, el de la
    llave más nueva del grupo que se retuvo), o si no lo trae, el de la clave (`link_de`). Ver el `retenidos.append()`
    de `main()`: el de la clave puede ser de otro grupo con el mismo nombre, servidor y fecha."""
    t = motivo + '. NO se sumó nada.'
    lk = link or link_de.get(clave)
    return '%s · %s' % (t, lk) if lk else t


def veredicto_vigente(lados, llaves, batallas=None, quien=None):
    """¿Queda en la memoria de #veredictos (`escuchar._VER_BATALLAS`, o `batallas`) algún veredicto de la pareja `lados`
    para alguna de las `llaves` (sus hallazgos: el mismo servidor y a menos de `escuchar.VER_VENTANA_H`)? Es lo que separa
    un veredicto que VENCIÓ de uno AMBIGUO: los dos hacen que `ganador_por_veredicto()` diga `None`. Ver
    `de_veredicto_cargado()`. Por cada veredicto suelto, con la misma comparación que usa el lector (`quien`, el suyo)."""
    if len(lados or ()) != 2:
        return False
    bats = E._VER_BATALLAS[0] if batallas is None else batallas
    for v in bats or ():
        for h in llaves or ():
            if E.ganador_por_veredicto(list(lados), h.get('guild'), h.get('cuando'), quien=quien, batallas=[v]):
                return True
    return False


def sumar_veredicto_vencido(limpias, d_grupo, cargada, base, nom, sv, fec, n_plantel, k=None, vigente=None):
    """⚖️ `(filas nuevas, d_grupo que queda, [(duda, ganador)])`: lo que decidió #veredictos y ya venció, del evento
    cargado (`de_veredicto_cargado()`), como lo suma `main()`. Pura: `main()` le pasa el evento cargado
    (`cargada_de()`), `k` (`_clave_rapero()`) y `vigente` (`veredicto_vigente()` con los hallazgos del grupo), y después
    corrige los nombres de las filas nuevas (`otro_en_servidor()`, `otro_en_evento()`, `por_bandera()`).

    🔴 VIVÍA SUELTO EN `main()` Y NINGÚN CASO LO MIRABA (revisión del frente, 20/11/2026): con `if False and` puesto
    adelante, `llaves_a_entrada.py --auto` y `llaves_casos.py --auto` seguían en verde. Probado con el #597."""
    if not (d_grupo and limpias and cargada):
        return [], list(d_grupo or ()), []
    rv = de_veredicto_cargado(d_grupo, cargada, k, vigente=vigente)
    nuevas = []
    for d, gan in rv:
        for otro in [x for x in d[4] if x != gan]:
            nuevas.append({
                'evento': base.get('evento') or nom, 'servidor': base.get('servidor') or sv,
                'fecha': base.get('fecha') or fec, 'participantes': base.get('participantes') or n_plantel,
                'ronda': d[1].lower(), 'ladoA': gan, 'ladoB': otro, 'ganador': gan,
                # ⚠️ LA MISMA NOTA QUE CUANDO EL VEREDICTO ESTABA (`filas_de()`, que sólo lo usa con dos lados): la carga
                # sale igual, y la corrida siguiente lo vuelve a encontrar en el evento cargado
                'notas': 'ganador según #veredictos'})
    usadas = {id(d) for d, _g in rv}
    return nuevas, [d for d in d_grupo if id(d) not in usadas], rv


def _cargadas():
    """Los eventos ya cargados (`datos/llaves_t1.json`), leídos una vez."""
    if _CARGADAS[0] is None:
        try:
            d = json.load(io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8'))
        except (OSError, ValueError):
            d = {}
        _CARGADAS[0] = [x for x in (d.values() if isinstance(d, dict) else d) if isinstance(x, dict)]
    return _CARGADAS[0]


def _clave_rapero():
    """Un nombre de llave -> como lo cuenta el ranking (`rankings.canon()`: FULLY es Oasis), normalizado.

    🔴 Y UN EQUIPO, INTEGRANTE POR INTEGRANTE (12/10/2026). La DESGRACIAS EN TOKYO VOL 26 PANDILLAS (#414, FFA, 06/10)
    se cargó dos veces: un barrido dirigido leyó un pedazo suelto de su llave, sin título, y entró como #457 con 15 de
    sus 24 personas. `ya_cargada()` no lo vio porque comparaba el lado entero: el cargado dice «Snow, BNA» y la lectura
    nueva «PAIN 🇨🇴 + BNA» (Pain es Snow). Ahora cada integrante pasa por `canon()` y el equipo se ordena."""
    try:
        import rankings as RK
        canon = RK.canon
    except Exception:                                    # noqa: BLE001
        def canon(x):
            return x
    try:
        import equipos as EQ

        def partes(x):
            return EQ.integrantes(x)[0]
    except Exception:                                    # noqa: BLE001
        def partes(x):
            return [x]

    def k(x):
        ms = [E.norm(canon(str(m or '').strip())) for m in (partes(str(x or '')) or [x])]
        ms = sorted(m for m in ms if m)
        return '+'.join(ms) if len(ms) > 1 else (ms[0] if ms else E.norm(canon(str(x or ''))))
    return k


def _dia_de(f):
    """«27/09» -> una fecha comparable (año fijo y bisiesto: sólo importa la distancia entre días), o None."""
    m = re.match(r'\s*(\d{1,2})/(\d{1,2})', str(f or ''))
    try:
        return datetime.date(2000, int(m.group(2)), int(m.group(1))) if m else None
    except ValueError:
        return None


def _pares_de(ll, k):
    """Las batallas de un evento cargado como pares de nombres (una de tres son tres pares)."""
    out = set()
    for r in ll.get('rondas') or []:
        for b in r.get('b') or []:
            lados = [k(x) for x in (b[0] if b else []) if k(x)]
            out |= {frozenset((a, c)) for i, a in enumerate(lados) for c in lados[i + 1:] if a != c}
    return out


def duplicados_cargados(cargadas=None):
    """`[(dup, orig, comunes, total)]`: los eventos YA CARGADOS que son otro cargado contado dos veces.

    🔑 Dlx, 07/10/2026 (las mejoras, «dale, haz todo»): los dos de hoy —#358 y #409— llevaban dos semanas y un día en
    el ranking y los encontró un jugador que se quejaba de otra cosa. `ya_cargada()` frena el que llega; esto busca el
    que ya entró, por la misma regla —casi todas las batallas del más chico en el otro, del mismo servidor, el mismo
    día o el siguiente—, y A DIFERENCIA de `ya_cargada()` también con el mismo nombre: dos números son dos eventos.
    `dup` es el que tiene MENOS batallas; si tienen las mismas, el de número más alto, el que entró después. 🔴 Era siempre
    el de número más alto, y en la Persephone Hades (FFA, 24/12/2026) la completa era la segunda: la #836 tenía 3 batallas y
    la #837 las 8, y la pregunta proponía sacar la #837. Pura: la pregunta la hace ✅ Decidir
    (`decidir.duplicados_corrida()`), y nunca se saca nada solo.
    """
    cargadas = _cargadas() if cargadas is None else cargadas
    k = _clave_rapero()
    evs = []
    for ll in cargadas:
        try:
            n = int(ll.get('n'))
        except (TypeError, ValueError):
            continue
        d = _dia_de(ll.get('fecha'))
        pares = _pares_de(ll, k)
        if d is not None and len(pares) >= YA_MIN:
            evs.append((n, ll.get('sv'), d, pares))
    out = []
    for i, (na, sa, da, pa) in enumerate(evs):
        for nb, sb, db, pb in evs[i + 1:]:
            if sa != sb or abs((da - db).days) > 1:
                continue
            chico = min(len(pa), len(pb))
            comunes = len(pa & pb)
            if comunes >= YA_PARTE * chico:
                # el que se va: el más chico; empatados, el que entró después
                dup, orig = sorted(((len(pa), -na), (len(pb), -nb)))
                out.append((-dup[1], -orig[1], comunes, chico))
    return sorted(out)


def final_como_llave(filas, dudas=()):
    """🔎 La final de una llave como la leyó el bot, armada como las de `datos/llaves_t1.json` —`{'rondas': [{'r':
    'Final', 'b': [[lados, ganador, nota], …]}]}`— para preguntarle a `finales.forma_ok()` si tiene forma de llave.

    Cada batalla UNA vez. La de tres o cuatro bandas es una fila por cada uno que cae (`filas_de()`), y la de «nadie
    siguió» de ✅ Decidir, una por cada uno contra el primero: acá vuelven a ser una —el mismo primero, el mismo que
    pasó y la misma marca—, como al guardarla (`llaves_web._juntar()`). `dudas`: las batallas sin ganador de
    `filas_de()`, `(evento, ronda, quiénes, razón, lados, …)`."""
    bats, juntas = [], {}
    for f in filas or ():
        if str(f.get('ronda') or '').strip().lower() != 'final':
            continue
        nota = str(f.get('notas') or '')
        b = [[f.get('ladoA') or '', f.get('ladoB') or ''], f.get('ganador') or '', nota]
        if 'banda' in nota.lower() or 'nadie siguió' in nota.lower():
            k = (E.norm(f.get('ladoA')), E.norm(f.get('ganador')), nota.split(';')[0].strip())
            if k in juntas:
                juntas[k][0].append(b[0][1])
                continue
            juntas[k] = b
        bats.append(b)
    for d in dudas or ():
        if len(d) >= 5 and E.nombre_de_ronda(d[1]) == 'FINAL':
            bats.append([list(d[4]), '', 'sin ganador'])
    return {'rondas': [{'r': 'Final', 'b': bats}]}


def sin_campeon(limpias, d_grupo, hq, en_pausa=lambda: False, forma=True):
    """🏁 Qué se hace con la llave de este grupo: `None` si tiene campeón y se carga; si no, `'en curso'` (espera, sin
    preguntar nada a Dlx), `'mal leída'` o `'incompleta'` («Bracket incompleto» en ✅ Decidir). `hq`: las horas que lleva
    quieta (`horas_quieta()`); `en_pausa()`, si el organizador avisó que sigue otro día (`pausada()`: se le pregunta
    sólo si hace falta).

    🔎 `'mal leída'` es la que tiene ganador en la final y no forma de llave (`tiene_campeon()`: el #562). Va a ✅
    Decidir como «Evento dudoso» —«No cuenta», o «Sí cuenta», que la carga como está— y NO como «Bracket incompleto»:
    ahí cada «Ganó X» le pagaría la final a todos los de las otras batallas (`con_campeon()`: «nadie siguió», y cada uno
    cobra esa ronda). Mientras se juega espera igual que cualquiera: el #562 se leyó 21 minutos después de publicado.
    `forma=False`: lo que Dlx ya dijo —un «Sí cuenta», la final o el campeón que eligió— manda sobre la forma."""
    if tiene_campeon(limpias, d_grupo if forma else None):
        return None
    # 📢 o en pausa, si el organizador avisó que sigue otro día (`pausada()`; sólo se le pregunta al vigía cuando ya pasó
    # la espera de siempre)
    if hq is not None and (hq < QUIETA_H or (hq < PAUSADA_H and en_pausa())):
        return 'en curso'
    return 'mal leída' if forma and tiene_campeon(limpias) else 'incompleta'


def tiene_campeon(filas, dudas=None):
    """`True` si alguna fila es la FINAL con ganador: se sabe quién ganó.

    🔴 EN LA DOBLE, LA ÚLTIMA FINAL (FFA, Doble Eliminación Vol. 2, 08/10/2026). Si el que viene de perdedores gana
    la gran final, se juega otra —la revancha— y la primera ya tiene ganador (`escuchar._resolver_doble()`): con
    «alguna fila» la llave se cargaba mientras se jugaba la segunda, sin campeón. Ahí manda la última.

    🔎 Y CON FORMA DE LLAVE, si vienen las batallas sin ganador (`dudas`): #562 FMS ZZZ (LKR, 02/11/2026). El ciclo la
    vio a medio jugar, unos 21 minutos después de publicada, leyó UNA ronda «Final» con 8 batallas —una con ganador— y
    la cargó: Calíz cobró campeón (10.000) por ganar una batalla de primera ronda, y Leonart subcampeón (3.750). Antes
    de la corrida siguiente la llave se borró de Discord, y el evento quedó así. Una final tiene a lo sumo dos batallas
    (la final y el tercer puesto): es la regla de `finales.forma_ok()`, que hasta hoy se miraba recién al preguntarle
    al organizador y a las 48 h, con el evento ya cargado. Medido el 20/11/2026 sobre los 298 eventos de
    `datos/llaves_t1.json`: sólo la #562 no la cumple (la #533, con sus tres finales, ya se partió en tres eventos).
    Una llave sin forma de llave NO tiene campeón: no se carga, y quien llama decide qué se hace con ella. Sin
    `dudas`, como antes: quien sólo quiere saber si ya hay ganador —para no ir a buscarlo a la llave, a la final o al
    campeón de ✅ Decidir— no mira la forma."""
    if dudas is not None:
        try:
            import finales as FIN
            if not FIN.forma_ok(final_como_llave(filas, dudas)):
                return False
        except ImportError:
            pass

    def es(f, r):
        return str(f.get('ronda') or '').strip().lower() == r
    fin = [f for f in filas if es(f, 'final')]
    if any(es(f, 'llave de perdedores') for f in filas):
        return bool(fin) and bool(str(fin[-1].get('ganador') or '').strip())
    # 🏆 R24: la final «sin campeón» también está resuelta (los dos cobran el promedio): si no, se volvía a preguntar
    if any(SIN_FINAL_NOTA in str(f.get('notas') or '').lower() for f in filas if es(f, 'semifinales')):
        return True                                       # 🥈 R26: sin final, resuelta igual
    return any(str(f.get('ganador') or '').strip() or SIN_CAMPEON_NOTA in str(f.get('notas') or '').lower()
               for f in fin)


#: 🔎 por qué no se cargó la llave sin forma de llave (`tiene_campeon()`): lo lee Dlx en ✅ Decidir, «No sumó nada porque…»
MAL_LEIDA = ('la final tiene %d batallas, y una final tiene a lo sumo dos (la final y el tercer puesto): lo más seguro '
             'es que el bot leyó mal la llave. Si la llave está bien, «Sí cuenta» la carga como está')
#: 🏆 la nota de la final que se carga sin campeón (R24 de ✅ Decidir): la lee `motor.procesar()`
SIN_CAMPEON_NOTA = 'sin campeón'
#: 🥈 la nota de las semis de una llave «sin final» (R26): cobran la semifinal con `cobra:`
SIN_FINAL_NOTA = 'sin final'


def horas_quieta(grupo, ahora=None):
    """Horas desde lo último que se hizo con la llave: publicarla o editarla.

    `None` si ningún mensaje trae hora, y quien llama lo trata como
    quieta: una llave que no se puede ubicar en el tiempo no puede
    esperar para siempre sin que nadie la vea.
    """
    ahora = ahora or datetime.datetime.now(datetime.timezone.utc)
    ult = None
    for h in grupo['llaves']:
        for k in ('editado', 'cuando'):
            t = str(h.get(k) or '').strip()
            if not t:
                continue
            try:
                t = datetime.datetime.fromisoformat(t.replace('Z', '+00:00'))
            except ValueError:
                continue
            if t.tzinfo is None:
                t = t.replace(tzinfo=datetime.timezone.utc)
            if ult is None or t > ult:
                ult = t
    return None if ult is None else (ahora - ult).total_seconds() / 3600.0


def _primera_ronda(h):
    """`(ronda, {parejas})` de la primera ronda de una llave: cada pareja es
    el conjunto de sus lados normalizados."""
    rs = E.rondas_de(h.get('texto') or '')
    if not rs:
        return None, set()
    r, bs = rs[0]
    pares = set()
    for b in bs:
        lados = frozenset(E.norm(x) for x in b if E.norm(x))
        if len(lados) >= 2:
            pares.add(lados)
    return E.ALIAS.get(r, r), pares


def sin_sorteos_viejos(llaves):
    """Las llaves de un evento sin los sorteos que el organizador rehízo.

    🔴 DESGRACIAS EN TOKYO VOL 15 MULTIVERSE (FFA, 28/09/2026) SE PUBLICÓ DOS
    VECES CON OTRO SORTEO, y la vieja quedó en el canal. Las dos tienen la
    misma gente, así que `agrupar()` las junta —bien: es un evento—, pero
    las batallas de la vieja nunca se pelearon: cuando se llenara la nueva,
    las de la vieja iban a ✅ Decidir como «¿Quién ganó?» de peleas que no
    existieron. Y la página mostraba dos «En vivo» del mismo evento.

    ⚠️ LA REGLA: la más nueva manda, y una más vieja se descarta si su
    primera ronda es LA MISMA RONDA con otras parejas —menos del 80 % de las
    suyas están en la nueva—. Una reposteada idéntica, o la misma llave más
    llena, comparte las parejas y se sigue juntando como siempre; la mitad
    de una llave partida empieza en otra ronda y no se toca.
    """
    if len(llaves) < 2:
        return llaves
    orden = sorted(llaves, key=lambda h: str(h.get('cuando') or ''), reverse=True)
    r0, p0 = _primera_ronda(orden[0])
    out = [orden[0]]
    for h in orden[1:]:
        r, p = _primera_ronda(h)
        if r0 and r == r0 and p and p0 and len(p & p0) < 0.8 * len(p):
            h['_sorteo_viejo'] = True
            continue
        out.append(h)
    # el orden de siempre: el que traían (ver `sin_repetir()`)
    quedan = {id(h) for h in out}
    return [h for h in llaves if id(h) in quedan]


def sin_copias_a_medias(llaves):
    """Las llaves de un evento sin la copia que quedó con los casilleros sin llenar, si hay otra COMPLETA del mismo cuadro.

    🔴 CUADRO DEL TORNEO (#795, WOF, 14/12/2026) TIENE DOS MENSAJES. Uno lo publicó widervarox a las 4:03 PM ET y lo fue llenando:
    su última edición, a las 5:12 PM, dice la final y el campeón. El otro lo copió otra persona a las 4:42 PM y no lo tocó más:
    «Ganador semifinal 1 vs Ganador semifinal 2». Se leía la copia, porque es la más nueva.

    ⚠️ Sólo si comparten la primera ronda (el 80 % de las parejas, como `sin_sorteos_viejos()`), la copia tiene casilleros y la
    otra ninguno y su final con ganador. Pura."""
    if len(llaves) < 2:
        return llaves
    hueco = {id(h): bool(huecos_de([(r, b) for r, bs in E.rondas_de(h.get('texto') or '') for b in bs])) for h in llaves}
    llenas = [h for h in llaves if not hueco[id(h)] and _final_jugada(h)]
    out = []
    for h in llaves:
        r, p = _primera_ronda(h)
        if hueco[id(h)] and p and any(_primera_ronda(x)[0] == r and len(p & _primera_ronda(x)[1]) >= 0.8 * len(p) for x in llenas):
            h['_copia_a_medias'] = True
            continue
        out.append(h)
    return out


#: 🔴 dos llaves con la final jugada, publicadas a más de esto una de otra, son DOS eventos aunque tengan la misma
#: gente (ver `otro_evento()`)
HORAS_OTRO_EVENTO = 12


def _final_jugada(h):
    """`True` si la llave trae la final con su ganador. Se guarda en el hallazgo: `agrupar()` corre varias veces."""
    if '_final_jugada' not in h:
        try:
            rs = E.resolver(h.get('texto') or '')
        except Exception:                                # noqa: BLE001
            rs = []
        h['_final_jugada'] = any(isinstance(r, (list, tuple)) and len(r) >= 3 and bool(r[2])
                                 and E.ALIAS.get(str(r[0]).upper(), str(r[0]).upper()) == 'FINAL' for r in rs or [])
    return h['_final_jugada']


def otro_evento(g, h):
    """`True` si la llave `h` no puede ser del evento del grupo `g` aunque comparta su gente: las dos traen la final
    jugada y se publicaron a más de `HORAS_OTRO_EVENTO` una de otra.

    🔴 FMS CEUTA, 16/11/2026: ahí juegan casi siempre las mismas diez personas, así que dos eventos distintos comparten
    el plantel. PUERTA MAGICA (23/09, de krishsss) y YYY891 (24/09, de eresmatrot) tienen 5 de sus 6 personas en común,
    cada una con su final y su podio, a 23,5 h. `agrupar()` las juntaba, el plantel sumado llegaba a 8 —el mínimo de un
    Tier 3— y `sin_sorteos_viejos()` tiraba PUERTA MAGICA como si fuera un sorteo rehecho: un evento perdido y otro
    que sumaba con gente que no jugó.

    ⚠️ LAS DOS CON LA FINAL JUGADA, NO UNA. Una llave partida en mensajes —las rondas en uno, la final en otro, a veces
    al día siguiente— trae la final en una sola parte, y se sigue juntando. Un sorteo rehecho nunca tiene final. Y una
    reposteada se publica en horas: medido sobre lo cargado al 16/11, de los 7 eventos con más de una llave el que más
    separa las suyas lo hace a 2 h."""
    th = _ms_de(h.get('cuando'))
    if th is None or not _final_jugada(h):
        return False
    for x in g['llaves']:
        tx = _ms_de(x.get('cuando'))
        if tx is not None and abs(th - tx) > HORAS_OTRO_EVENTO * 3600000 and _final_jugada(x):
            return True
    return False


#: 🖼️ cuánto de la gente de una imagen vieja tiene que estar en la nueva para ser la misma llave (`sin_imagenes_viejas()`)
IMAGEN_DENTRO = 0.8


def sin_imagenes_viejas(g):
    """Un grupo NUEVO, sin las imágenes que la más nueva ya trae —la misma llave, más vieja—; las que se tiraron, en
    `_viejas`. `g` no se toca.

    🖼️ DUO STYLE (DDS, 06/11/2026) SE PUBLICÓ EN CINCO IMÁGENES, una por ronda jugada: una imagen no se edita, así que
    cada avance es un mensaje nuevo, y la IA lee cada una un poco distinto. Las tres que son llave, leídas como duplas
    (`escuchar.duplas_de_imagen()`), caen en el mismo grupo, y las dos viejas agregaban al plantel lo que la IA leyó
    mal: «REPLUSAN» y «RAUBLES» —gente que no existe— y «BLACKDMAN», que daban 36 participantes donde hubo 32; y la de
    las 9:18 PM, con las semis copiadas tres veces, 19 batallas sin ganador para ✅ Decidir. `sin_sorteos_viejos()` las
    tiraba de casualidad, como sorteos rehechos, porque la de las 8:44 PM comparte 6 de sus 8 octavos con la última (el
    corte es 80 %). Probado con «RAIBLES» bien leído en esa imagen: se quedaba, y entraban un octavo de más («SADIK +
    SOL 🆚 BLACK DMON + CARLOS») y 36 participantes.
    ⚠️ LA MÁS NUEVA TAMBIÉN LEE MAL, y por eso esto no decide quién es quién. «BLACK DMON» SÍ existe: Black Dmon
    🇪🇨🇺🇸, inscripto con su cuenta (698611862031433779, LA ISLA DE OKINAWA V.4, FFA, 30/10), y el afiche de los
    BOMBOS escribe «BLACK DMON X CARLOS». La imagen de las 8:44 PM lo leyó bien y la que se queda, la de las 10:45 PM,
    lo leyó «BLACK DIWON». Antes de cargar DUO STYLE hace falta el alias BLACK DIWON -> Black Dmon, o el octavo que
    perdieron (625) va a un nombre que no es nadie.

    La más nueva manda, como en `sin_sorteos_viejos()`, y una vieja se va si su gente está en la nueva (`IMAGEN_DENTRO`)
    y no trae más rondas. ⚠️ Sólo imágenes: las de texto no se repiten, se editan. Y la mitad de una llave publicada en
    otra imagen no se va: su gente no está en la otra mitad. El plantel se vuelve a contar sin ellas.

    🔴 Y NO VA EN `agrupar()` (20/11/2026): corre recién al armar las filas (`main()`, `para_ver()`) y al contar el
    plantel de los que suman sólo a la Temporada (`no_suman()`). Adentro de `agrupar()` cambiaba dos cosas que no debía:
      · la IDENTIDAD del evento —nombre, fecha, lo ya guardado, el anuncio—, que sale de todas las llaves del grupo: una
        imagen nueva publicada después de medianoche ET le movía la fecha del 06/11 al 07/11, contra la regla de
        `fecha_de()` («el evento se jugó cuando se publicó la primera»), y una sin título le cambiaba el nombre a
        «(sin titulo)»; eso deja huérfano lo que Dlx ya decidió de ese evento;
      · y en `no_suman()` las imágenes tiradas no entraban a «chicas»: un evento de 6 personas en un servidor que pide 8
        (Tier 2 y 3, `tiers.PRESET`) quedaba con su imagen vieja sumando sola al ranking."""
    imgs = sorted([h for h in g['llaves'] if h.get('imagen')], key=lambda h: str(h.get('cuando') or ''), reverse=True)
    if len(imgs) < 2:
        return dict(g, _viejas=[])
    n0 = imgs[0]
    p0 = plantel(n0.get('texto') or '', ids_de(n0))
    r0 = {E.ALIAS.get(r, r) for r, bs in E.rondas_de(n0.get('texto') or '') if bs}
    fuera = set()
    for h in imgs[1:]:
        p = plantel(h.get('texto') or '', ids_de(h))
        r = {E.ALIAS.get(x, x) for x, bs in E.rondas_de(h.get('texto') or '') if bs}
        if p and len(p & p0) >= IMAGEN_DENTRO * len(p) and len(r) <= len(r0):
            fuera.add(id(h))
    if not fuera:
        return dict(g, _viejas=[])
    quedan = [h for h in g['llaves'] if id(h) not in fuera]
    return dict(g, llaves=quedan, _viejas=[h for h in g['llaves'] if id(h) in fuera],
                plantel=set().union(*(plantel(h.get('texto') or '', ids_de(h)) for h in quedan)))


def agrupar(hallazgos):
    """Junta las llaves que son el MISMO evento, por plantel (y no dos eventos jugados en días distintos con la misma
    gente: `otro_evento()`). ⚠️ Con TODAS sus imágenes: de cuál salen las filas lo dice `sin_imagenes_viejas()`, que
    corre después."""
    grupos = []
    for h in hallazgos:
        p = plantel(h['texto'], ids_de(h))
        if len(p) < MIN_PLANTEL:
            h['_chico'] = True
            grupos.append({'plantel': p, 'llaves': [h]})
            continue
        for g in grupos:
            if g['llaves'][0].get('_chico'):
                continue
            if parecido(g['plantel'], p) >= IGUAL and not otro_evento(g, h):
                g['llaves'].append(h)
                g['plantel'] |= p
                break
        else:
            grupos.append({'plantel': p, 'llaves': [h]})
    return grupos


def _self_check():
    a = ('`[ OCTAVOS ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n'
         '`[ FINAL ]`\n⌞Ana⌝ 🆚 ⌞Caro⌝')
    # la misma, republicada con otro ID y el titulo cambiado
    b = ('# COPA X\n`[ OCTAVOS ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n'
         '`[ FINAL ]`\n⌞Ana⌝ 🆚 ⌞Caro⌝\n🥇 CAMPEÓN: Ana')
    # otra distinta
    c = ('`[ OCTAVOS ]`\n⌞Eze⌝ 🆚 ⌞Fer⌝\n⌞Gala⌝ 🆚 ⌞Hugo⌝\n'
         '`[ FINAL ]`\n⌞Eze⌝ 🆚 ⌞Gala⌝')
    mal = 0
    # 🤝 las llaves de un servidor que no suma no pasan a Entrada (20/10/2026)
    si, no = no_suman([{'guild': '1'}, {'guild': '2'}, {'guild': 3}], fuera={'2', '3'}, solo_temp=set())
    _s2, _n2 = no_suman([{'guild': '7', 'cuando': '2026-10-20T01:00:00+00:00', 'texto': 'A vs B'}], fuera=set(), solo_temp={'7'})
    ok = [h['guild'] for h in si] == ['1'] and len(no) == 2 and not _s2 and len(_n2) == 1
    mal += not ok
    print('\n  %s las llaves de los servidores que no suman se leen y no entran al ranking' % ('✅' if ok else '🔴'))
    # 🧩 los casilleros sin llenar (15/12/2026, el #795 de WOF)
    _w = ('🏆 CUADRO DEL TORNEO\n🔥 CUARTOS DE FINAL\n1. Meta 🇲🇽 vs Shadow 🇨🇴\n2. RanaMexica 🇲🇽 vs MCO 🇦🇷\n3. Hanzo vs DarnBless 🇨🇴\n'
          '4. 8Ball Pool 🇨🇨 vs Apotheosis 🇵🇦\n⚔️ SEMIFINALES\n- Semifinal 1. Meta 🇲🇽  vs Last\n- Semifinal 2: DarnBless 🇨🇴 vs Ganador batalla 4\n'
          '👑 FINAL\n- Ganador semifinal 1 vs Ganador semifinal 2')
    _t, _p = sin_casilleros(_w, E.resolver)
    _staff = {('SEMIFINALES', 'Last'): 'Meta', ('SEMIFINALES', 'Ganador batalla 4'): 'DarnBless'}
    _dc = lambda r, ls: next((x for x in ls if (r, ls[-1].split(' 🇺')[0]) in _staff                      # noqa: E731
                              and x.startswith(_staff[(r, ls[-1].split(' 🇺')[0])])), None)
    _t9, _p9 = sin_casilleros(_w, E.resolver, _dc)
    _r9 = [(b[0], b[1], b[2]) for b in E.resolver(_t9)]
    _f9, _d9 = sin_huecos([{'ronda': 'semifinales', 'ladoA': 'DarnBless 🇨🇴', 'ladoB': 'Ganador batalla 4', 'ganador': 'DarnBless 🇨🇴', 'notas': ''},
                           {'ronda': 'final', 'ladoA': 'Ganador semifinal 1', 'ladoB': 'Ana', 'ganador': 'Ganador semifinal 1', 'notas': ''}],
                          [('E', 'SEMIFINALES', 'Ganador vs Ganador', 'x', ['Ganador batalla 4', 'Ganador semifinal 1']), ('E', 'CUARTOS', 'A vs B', 'x', ['A', 'B'])],
                          {'Ganador batalla 4', 'Ganador semifinal 1'})
    ok = ('Semifinal 1.' not in _t and set(_p) >= {'Ganador semifinal 1', 'Ganador batalla 4'}
          and _r9[-1][0] == 'FINAL' and [E.norm(x) for x in _r9[-1][1]] == ['meta', 'darnbless'] and _r9[-1][2] is None
          and _p9 == ['Ganador batalla 4'] and len(plantel(E.traducir(_w))) == 9
          and len(_f9) == 1 and _f9[0]['ladoB'] == NO_SE_SABE and _f9[0]['notas'] == 'Sin integrantes: ' + NO_SE_SABE
          and [d[1] for d in _d9] == ['CUARTOS'])
    mal += not ok
    print('\n  %s un casillero sin llenar («Ganador semifinal 1») nunca es una persona, ni cobra, ni se pregunta: con las semis que '
          'contestó el staff, la final del #795 es Meta contra DarnBless, sin ganador' % ('✅' if ok else '🔴 %s' % ((_r9, _p9, _f9, _d9, len(plantel(E.traducir(_w)))),)))
    # 👯 PUERTAS TORCIDAS (WOF, #841, 25/12/2026): duplas entre paréntesis, «Dupla 4», un suplente, el renglón de plantilla
    # abajo de la final de verdad, el 3.º escrito entre paréntesis y «Juancito//MCO», que es uno
    _wd = E.traducir('Dupla 1: Juancito//MCO 🇦🇷 + Drakm 🇦🇷\nDupla 2: Ana 🇪🇸 + Bea 🇵🇪\nDupla 3: Cami 🇨🇴 + Dani 🇨🇱\nDupla 4: Eva 🇪🇸 + Fer 🇨🇱\n'
                     'Semifinal 1\n(Cami 🇨🇴 & Dani 🇨🇱) VS Dupla 4 (Eva 🇪🇸 & Fer 🇨🇱)\nSemifinal 2\nDupla 2 (Ana 🇪🇸 & Bea 🇵🇪) VS Dupla 1\n'
                     'TERCER LUGAR\n(Ana 🇪🇸 & Bea 🇵🇪) Vs (Eva 🇪🇸 & Fer 🇨🇱)\nGanador tercer puesto \n(Eva 🇪🇸 & Fer 🇨🇱)\n\nGran Final\n'
                     '(Juancito//MCO 🇦🇷 & Fer (suplente) 🇨🇱) VS (Cami 🇨🇴 & Dani 🇨🇱)\nGanador SF1 VS Ganador SF2\n'
                     '🏆 CAMPEONES: (Juancito//MCO 🇦🇷 & Fer (suplente) 🇨🇱)\n')
    _td, _pd = sin_casilleros(_wd, E.resolver)
    _rd = [(b[0], b[2]) for b in E.resolver(_td)]
    ok = (not _pd and len(plantel(_wd)) == 8
          and _rd == [('SEMIFINALES', 'Cami 🇨🇴 + Dani 🇨🇱'), ('SEMIFINALES', 'Juancito//MCO 🇦🇷 + Drakm 🇦🇷'),
                      ('TERCER LUGAR', 'Eva 🇪🇸 + Fer 🇨🇱'), ('FINAL', 'Juancito//MCO 🇦🇷 + Fer 🇨🇱')])
    mal += not ok
    print('  %s las duplas entre paréntesis (#841): ocho personas, una sola final, el 3.º y nadie llamado «Dupla 4»'
          % ('✅' if ok else '🔴 %s' % ((_pd, plantel(_wd), _rd),)))
    _w2 = (_w.replace('3. Hanzo', '3.Hanzo').replace(' vs Ganador batalla 4', 'vs8Ball Pool 🇨🇨')
           .replace('- Ganador semifinal 1 vs Ganador semifinal 2', '- Last vs 8Ball Pool 🇨🇨\n-campeon: 8 ball pool'))
    _hs = [{'texto': E.traducir(_w), 'cuando': '2026-12-14T21:42:22'}, {'texto': E.traducir(_w2), 'cuando': '2026-12-14T21:03:49'}]
    ok = (sin_sorteos_viejos(_hs) == _hs and sin_copias_a_medias(_hs) == _hs[1:] and sin_copias_a_medias(_hs[:1]) == _hs[:1]
          and sin_copias_a_medias([dict(_hs[0]), {'texto': E.traducir('# CUARTOS\n[A1] vs [B1]\n# FINAL\n[A1] vs [C1]\nCAMPEÓN: A1'), 'cuando': ''}])[0]['texto'] == _hs[0]['texto'])
    mal += not ok
    print('  %s la copia del cuadro que quedó con casilleros se va si el organizador completó la suya (#795)' % ('✅' if ok else '🔴'))
    _t1, _p1 = sin_casilleros('# CUARTOS\n[Ana] vs [Bea]\n[Cami] vs [Dani]\n[Eva] vs [Fer]\n[Gala] vs [Hugo]\n# SEMIFINAL\n'
                              '[Ganador 1] vs [Ganador 2]\n[Eva] vs [Hugo]\n# FINAL\n[Ganador 1] vs [Ganador 2]\nCAMPEÓN: Hugo\n', E.resolver,
                              lambda r, ls: next((x for x in ls if x in ('Ana', 'Dani', 'Hugo')), None))
    _r1 = [[E.norm(x) for x in b[1]] for b in E.resolver(_t1)]
    ok = _r1[4] == ['ana', 'dani'] and _r1[-1] == ['ana', 'hugo'] and _p1 == []
    mal += not ok
    print('  %s cada casillero en su ronda: «Ganador 1» en semis es el de la 1.ª de cuartos, y en la final el de la 1.ª semi' % ('✅' if ok else '🔴 %s' % _r1))
    _t2 = sin_etiquetas_de_cruce('CUARTOS\n[1] JULIX  🆚 KUNI  ➔ Ganador: KUNI\n[2] DOMINICK  🆚  NUMBER 🆚 WALKER   ➔ WALKER (EN REPLICA VS DOMINICK)\n'
                                  '[4] CHOP 🆚  DOMINICK➔ Ganador: CHOP\nSEMIS\n[SF1] KUNI [1]  🆚  WALKER [2]  ➔ Ganador: WALKER')
    ok = ('Ganador' not in _t2 and 'REPLICA' not in _t2 and '[1] JULIX  🆚 KUNI' in _t2 and '[4] CHOP 🆚  DOMINICK' in _t2
          and sin_etiquetas_de_cruce('Juan → Pedro') == 'Juan → Pedro' and sin_etiquetas_de_cruce('Fin ➡ vs dark') == 'Fin ➡ vs dark')
    mal += not ok
    print('   %s y la anotación «➔ Ganador: X» no queda pegada al nombre (el #789 de DDF)' % ('✅' if ok else '🔴'))
    print('\n  la huella del plantel')
    casos = [('una republicada se reconoce', a, b, True),
             ('un evento distinto NO', a, c, False)]
    for que, x, y, esperado in casos:
        ok = (parecido(plantel(x), plantel(y)) >= IGUAL) == esperado
        mal += not ok
        print('   %s %-32s %.2f' % ('✅' if ok else '🔴', que,
                                    parecido(plantel(x), plantel(y))))

    print('\n  qué se escribe y qué va a Pendientes')
    h = {'texto': b, 'guild': '1468472442925092958', 'servidor': 'FFA',
         'fecha': '21/09'}
    filas, dudas, _sab = filas_de(h)
    ok = len(filas) == 3 and all(f['ladoA'] == f['ganador'] for f in filas)
    mal += not ok
    print('   %s 3 batallas de dos lados, escritas' % ('✅' if ok else '🔴'))
    for f in filas:
        print('      %-10s %-8s vs %-8s -> %s'
              % (f['ronda'], f['ladoA'], f['ladoB'], f['ganador']))

    # 🔴 LA DE TRES BANDAS **ENTRA**, EN UNA FILA POR PERDEDOR. Antes se
    # tiraba entera y eso costaba los puntos de los dos lados que
    # perdieron: medido sobre el #349, **6 personas sin su puesto de
    # cuartos**.
    tres = ('`[ CUARTOS ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝ 🆚 ⌞Caro⌝\n⌞Dani⌝ 🆚 ⌞Eze⌝\n'
            '`[ FINAL ]`\n⌞Ana⌝ 🆚 ⌞Dani⌝')
    h3 = dict(h, texto=tres)
    f3, d3, s3 = filas_de(h3)
    de_tres = [f for f in f3 if 'triple' in f['notas']]
    ok = len(de_tres) == 2 and {f['ladoB'] for f in de_tres} == {'Beto', 'Caro'}
    mal += not ok
    print('\n   %s la de tres entra en 2 filas, una por perdedor   %s'
          % ('✅' if ok else '🔴',
             ' · '.join('%s vs %s' % (f['ladoA'], f['ladoB'])
                        for f in de_tres) or 'ninguna'))
    # ⚠️ Y LAS DOS LLEVAN LA NOTA «triple», que es lo que hace que NO
    # entren al `1v1`: una batalla a tres no son dos duelos. La
    # convención ya existía en `resultados._filas_uno()` y el lector
    # nunca la producía.
    ok = all('triple' in f['notas'] for f in de_tres)
    mal += not ok
    print('   %s y llevan la nota «triple», así que no cuentan como duelos'
          % ('✅' if ok else '🔴'))
    for d in d3:
        print('      a Pendientes: %s · %s' % (d[1], d[3]))

    # 🔴 QUE LA FILA ENTRE EN LA HOJA, que es lo que `--aplicar` no
    # probaba. `Entrada` mide 11 columnas y los campos son 9: las dos de
    # la izquierda son el instructivo. Sin este chequeo el error aparece
    # recien el dia que se escribe de verdad.
    # 🔴 EL CASO QUE DLX DESCRIBIO: *«a veces eliminan las llaves x error
    # pero lo vuelven a poner, y eso seria otro mensaje ID»*. Dos
    # mensajes del mismo evento con titulos distintos daban dos nombres
    # -> dos numeros en `Eventos Procesados` -> el evento contado dos
    # veces. Y `procesar_entrada` dice que ese es el unico error de la
    # cadena que **no se arregla volviendo a correr**.
    print('\n  una llave reposteada es UN evento, no dos')
    # ⚠️ LA COPIA NO ES IDENTICA, Y ESO ES EL CASO. Se repostea porque
    # la primera salió mal o incompleta, así que el plantel cambia un
    # poco — acá la repostada suma a Eva, que faltaba. Con planteles
    # IDÉNTICOS el parecido da 1,0 y agruparían con **cualquier**
    # umbral: el chequeo pasaría sin depender de `IGUAL`, que es
    # justo lo que la constante decide. Lo destapó
    # `herramientas/chequeo_que_no_chequea.py`.
    cuerpo = ('`[ SEMIFINALES ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n'
              '`[ FINAL ]`\n⌞Ana⌝ 🆚 ⌞Caro⌝\nCAMPEON: Ana')
    cuerpo2 = ('`[ CUARTOS ]`\n⌞Eva⌝ 🆚 ⌞Beto⌝\n' + cuerpo)
    # ⚠️ EL GUILD ES EL DE FFA Y SALE DE `datos/servidores.json`, igual
    # que en el camino real. Con un guild vacío `filas_de()` se va por
    # la rama de la duda y no escribe **ninguna** fila, con lo cual el
    # chequeo pasaba sin haber mirado lo que dice mirar — el conteo daba
    # `0 -> 0` y se leía como ✅.
    ffa = '1468472442925092958'
    dos = [{'texto': 'COPA DEL BARRIO VOL.3\n' + cuerpo,
            'guild': ffa, 'servidor': 'FFA', 'fecha': '01/01'},
           # la repostada: mismo evento, encabezado distinto, y con la
           # ronda que le faltaba a la primera
           {'texto': 'RESUBIDO\nCOPA DEL BARRIO VOL.3\n' + cuerpo2,
            'guild': ffa, 'servidor': 'FFA', 'fecha': '01/01'}]
    gs = agrupar(dos)
    casos = [('las dos se agrupan como un solo evento', len(gs) == 1)]
    if len(gs) == 1:
        nom = nombre_de(gs[0])
        crudo = [titulo(h['texto']) for h in gs[0]['llaves']]
        casos.append(('y los títulos crudos NO coinciden (%s)'
                      % ' / '.join(x[:16] for x in crudo),
                      len(set(crudo)) > 1))
        f1, _, _ = filas_de(gs[0]['llaves'][0], nombre=nom)
        f2, _, _ = filas_de(gs[0]['llaves'][1], nombre=nom)
        casos.append(('las dos escriben el mismo nombre de evento',
                      len({x['evento'] for x in f1 + f2}) == 1))
        # la repostada es un superconjunto: trae las mismas batallas
        # más la ronda que faltaba. Al unirlas tiene que quedar
        # exactamente la repostada, ni una batalla repetida ni una
        # perdida.
        unidas = sin_repetir(f1 + f2)
        casos.append(('las batallas no se cuentan dos veces (%d -> %d)'
                      % (len(f1 + f2), len(unidas)),
                      len(unidas) == len(f2) < len(f1 + f2)))
        casos.append(('y la ronda que sólo traía la repostada se queda',
                      any(x['ronda'] == 'cuartos' for x in unidas)))
        # 🔴 LA FECHA ES LA OTRA MITAD DE LA CLAVE. Con el nombre común
        # pero una fecha por mensaje, `numeros_por_evento()` vuelve a
        # ver dos eventos: el arreglo se mudaba un campo a la derecha.
        g2 = {'llaves': [
            {'texto': dos[0]['texto'], 'guild': ffa,
             'cuando': '2026-09-10T20:00:00+00:00'},
            {'texto': dos[1]['texto'], 'guild': ffa,
             'cuando': '2026-09-13T04:00:00+00:00'}]}
        fec = fecha_de(g2)
        casos.append(('y la fecha del grupo es la del posteo original '
                      '(%s, no 13/09)' % fec, fec == '10/09'))
        fs = {x['fecha'] for h in g2['llaves']
              for x in filas_de(h, nombre='X', fecha=fec)[0]}
        casos.append(('las dos escriben esa misma fecha', fs == {'10/09'}))
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 EL CORTE DE TEMPORADA, EN LOS DOS SENTIDOS. Probar sólo que
    # deja afuera lo viejo no distingue el filtro que anda del filtro
    # que se come todo: hoy las dos versiones dicen «0 llaves», porque
    # las 25 que hay son de la pre.
    print('\n  el corte de temporada')
    ini = TEMP.INICIO
    # ⚠️ CON CUENTAS DE FECHA, NO REEMPLAZANDO TEXTO: esto armaba «antes» con
    # `.replace('2026-09-22', …)`, y desde el arranque de la T1 `INICIO` es
    # otra fecha —el reemplazo no hacía nada y la prueba se ponía en rojo—
    import datetime as _dt
    _i = _dt.datetime.fromisoformat(ini)
    antes = (_i - _dt.timedelta(days=1)).isoformat()
    despues = (_i + _dt.timedelta(hours=12)).isoformat()
    dentro, fuera = de_esta_temporada([
        {'cuando': antes}, {'cuando': despues}, {'cuando': ini},
        {'cuando': ''}, {},
    ])
    casos = [
        ('lo de después entra', len(dentro) == 2),
        ('lo de antes queda afuera', fuera == 3),
        ('el instante exacto del inicio entra',
         any(h['cuando'] == ini for h in dentro)),
        # ⚠️ SIN FECHA NO ENTRA: no se puede ubicar en ninguna
        # temporada, y el beneficio de la duda es cómo se cuela una
        # llave de la pre.
        ('sin fecha NO entra',
         not any((h.get('cuando') or '') == '' for h in dentro)),
        ('y nada se pierde: entran + afuera = todas',
         len(dentro) + fuera == 5),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  sin campeón no se suma: ¿terminó o sigue?')
    ahora = datetime.datetime(2026, 9, 24, 12, 0,
                              tzinfo=datetime.timezone.utc)
    g_viejo = {'llaves': [{'cuando': '2026-09-23T03:26:17.654000+00:00',
                           'editado': ''}]}
    g_editado = {'llaves': [{'cuando': '2026-09-23T03:26:17+00:00',
                             'editado': '2026-09-24T10:00:00+00:00'}]}
    casos = [
        ('con la final y su ganador, hay campeón',
         tiene_campeon([{'ronda': 'final', 'ganador': 'Ana'}])),
        ('la semi ganada NO es campeón',
         not tiene_campeon([{'ronda': 'semifinales', 'ganador': 'Ana'}])),
        ('la final sin ganador NO es campeón',
         not tiene_campeon([{'ronda': 'final', 'ganador': ''}])),
        ('en la doble manda la última final: con la revancha sin jugar, todavía no hay campeón (FFA, 08/10)',
         not tiene_campeon([{'ronda': 'llave de perdedores', 'ganador': 'Pi'}, {'ronda': 'final', 'ganador': 'Pi'},
                            {'ronda': 'final', 'ganador': ''}])
         and tiene_campeon([{'ronda': 'llave de perdedores', 'ganador': 'Pi'}, {'ronda': 'final', 'ganador': 'Pi'},
                            {'ronda': 'final', 'ganador': 'Ma'}])),
        ('publicada hace 32 h y sin tocar: terminó',
         horas_quieta(g_viejo, ahora) >= QUIETA_H),
        ('editada hace 2 h: manda la edición, sigue en curso',
         abs(horas_quieta(g_editado, ahora) - 2.0) < 1e-6),
        ('sin ninguna hora: None, y quien llama la da por quieta',
         horas_quieta({'llaves': [{'cuando': '', 'editado': ''}]},
                      ahora) is None),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔎 LA LLAVE SIN FORMA DE LLAVE NO TIENE CAMPEÓN (auditoría de los lectores del 19/11/2026, punto 7): #562 FMS ZZZ
    # (LKR, 02/11/2026), con sus 8 batallas como quedaron en `datos/llaves_t1.json` y el veredicto que le dio a Calíz la
    # suya (#veredictos, 22:14 UTC, unos 11 minutos después de publicada la llave). Ver `tiene_campeon()`
    print('\n  la llave sin forma de llave no tiene campeón: la «Final» de 8 del #562')
    _v562 = [{'id': '1566938693443391491', 'sv': 'LKR', 'g': str(h.get('guild')), 'pub': 1793657696000,
              'a': 'Leonar-T 🇲🇽', 'b': 'Calíz', 'ganador': 'Calíz', 'votos': '2–1'}]
    _t562 = E.LLAVE_562.replace('8VOS DE FINAL', 'FINAL').replace('## 4TOS DE FINAL\nCalíz 🆚 ⌞⌝\n', '')
    _ver_antes = E._VER_BATALLAS[0]
    E._VER_BATALLAS[0] = _v562
    try:
        f562, d562, _s = filas_de(dict(h, texto=_t562, cuando='2026-11-02T22:03:45+00:00'))
        f8v, d8v, _s = filas_de(dict(h, texto=E.LLAVE_562, cuando='2026-11-02T22:03:45+00:00'))
    finally:
        E._VER_BATALLAS[0] = _ver_antes

    def fin(a, b, g='', nota=''):
        return {'ronda': 'final', 'ladoA': a, 'ladoB': b, 'ganador': g, 'notas': nota}
    _tri = [fin('Ana', 'Bea', 'Ana', 'triple (3 bandas)'), fin('Ana', 'Cami', 'Ana', 'triple (3 bandas)')]
    _cero = [dict(fin('', x), notas='triple (4 bandas, pasan 0)') for x in ('Ana', 'Bea', 'Cami', 'Dora')]
    _nadie = [fin('Ana', 'Bea', '', 'cobra: Ana; cobra: Bea; cobra: Cami; nadie siguió: ✅ Decidir'),
              fin('Ana', 'Cami', '', 'cobra: Ana; cobra: Bea; cobra: Cami; nadie siguió: ✅ Decidir')]
    _n = lambda f, d=(): len(final_como_llave(f, d)['rondas'][0]['b'])     # noqa: E731
    casos = [
        ('#562 como se leyó —una «Final» de 8, y Calíz ganó la suya por #veredictos—: sin mirar la forma había campeón '
         '(y se cargó); mirándola, no',
         tiene_campeon(f562) and not tiene_campeon(f562, d562) and _n(f562, d562) == 8
         # (el nombre, sin mirar cómo se escribe: con la Lista de hoy sale «Calíz 🇲🇽», el 20/11 salía «Caliz🇲🇽»)
         and [E.norm(f['ganador']) for f in f562 if f['ronda'] == 'final'] == ['caliz']),
        ('… y con «8VOS DE FINAL» son octavos: Calíz pasa, y sin final no hay campeón (`escuchar.RONDA_NUMERO`)',
         [f['ronda'] for f in f8v] == ['octavos'] and {str(d[1]) for d in d8v} == {'OCTAVOS'}
         and not tiene_campeon(f8v, d8v)),
        ('una final de verdad sigue teniendo campeón: la final y el tercer puesto que la llave no marcó',
         tiene_campeon([fin('Ana', 'Bea', 'Ana')], [('X', 'FINAL', 'Cami vs Dora', 'x', ['Cami', 'Dora'])])),
        ('… la de tres bandas (dos filas, una batalla), y la doble con la revancha (FFA, 08/10)',
         _n(_tri) == 1 and tiene_campeon(_tri, [])
         and tiene_campeon([{'ronda': 'llave de perdedores', 'ganador': 'Pi'}, fin('Ma', 'Pi', 'Pi'),
                            fin('Ma', 'Pi', 'Ma')], [])),
        ('… la de cuatro donde no pasa nadie (cuatro filas) y el «nadie siguió» de ✅ Decidir (dos): una batalla cada una',
         _n(_cero) == 1 and _n(_nadie) == 1 and _n(_nadie + [fin('Dora', 'Eva', 'Dora')]) == 2),
        ('tres finales con ganador no tienen forma de llave (IRLANDA FREESTYLE, FRZ, 27/10: tres llaves en un número)',
         not tiene_campeon([fin('Dynoco', 'MTZ', 'Dynoco'), fin('Dynoco', 'Erian', 'Dynoco'),
                            fin('Ragna', 'Andresito', 'Ragna')], [])),
        ('sin las batallas sin ganador, como antes: no mira la forma (`ganador_marcado()`, la final y el campeón de Dlx)',
         tiene_campeon([fin('Dynoco', 'MTZ', 'Dynoco'), fin('Dynoco', 'Erian', 'Dynoco'),
                        fin('Ragna', 'Andresito', 'Ragna')])),
        # 🏁 y qué se hace con ella (`sin_campeon()`): el #562 se leyó a los 21 minutos de publicado
        ('#562 a los 21 minutos: espera como cualquier llave que se está jugando, sin cargar ni preguntar nada',
         sin_campeon(f562, d562, 0.35) == 'en curso'),
        ('#562 quieta 13 h: «mal leída», a ✅ Decidir como «Evento dudoso» (No cuenta / Sí cuenta), no como «Bracket '
         'incompleto»', sin_campeon(f562, d562, 13) == 'mal leída' and '8 batallas' in MAL_LEIDA % _n(f562, d562)),
        ('… con el «Sí cuenta» de Dlx (o la final o el campeón que eligió) se carga como está',
         sin_campeon(f562, d562, 13, forma=False) is None),
        ('… y lo de antes, igual: con campeón se carga, sin final quieta es «Bracket incompleto», y en pausa espera',
         sin_campeon([fin('Ana', 'Bea', 'Ana')], [], 13) is None and sin_campeon(f8v, d8v, 13) == 'incompleta'
         and sin_campeon(f8v, d8v, 20, lambda: True) == 'en curso'
         and sin_campeon(f8v, d8v, 20, lambda: False) == 'incompleta'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  la Parte 2 de la guía: pokemon, invitado, draft, fases')
    hp = dict(h, texto=('`[ SEMIFINALES ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n'
                        '`[ FINAL ]`\n⌞Ana⌝ ⌞Beto (P)⌝ 🆚 ⌞Caro⌝ ⌞Eze⌝\n'
                        '🥇 CAMPEÓN: Ana + Beto'))
    fp = marcar_revividos(marcar_walkins(marcar_pokemones(
        filas_de(hp)[0], [hp['texto']]), [hp['texto']]), [hp['texto']])
    fin = [f for f in fp if f['ronda'] == 'final']
    notas = ' '.join(f['notas'] for f in fp)
    # ⚠️ EN DUPLAS, que es como se escribe una absorción: en un 1v1 el que
    # pierde y reaparece con el ganador deja la batalla sin ganador —los
    # dos «pasan»— y no hay derrota que conservar
    dr = dict(h, texto=('# DRAFT KINGS\n`[ CUARTOS ]`\n⌞Ana⌝ ⌞Fer⌝ 🆚 ⌞Beto⌝ ⌞Gus⌝\n'
                        '⌞Caro⌝ ⌞Hugo⌝ 🆚 ⌞Dani⌝ ⌞Ivan⌝\n`[ FINAL ]`\n'
                        '⌞Ana⌝ ⌞Fer⌝ ⌞Beto⌝ 🆚 ⌞Caro⌝ ⌞Hugo⌝ ⌞Dani⌝\n'
                        '🥇 CAMPEÓN: Ana + Fer + Beto'))
    fd = marcar_revividos(filas_de(dr)[0], [dr['texto']])
    rv = dict(dr, texto=dr['texto'].replace('# DRAFT KINGS', '# COPA'))
    # 🔑 las PANDILLAS son un draft (Dlx, 14/10/2026: «no es revivido, así es el formato pandillas»)
    # el absorbido sin ninguna palabra: Beto pierde cuartos con Ana y vuelve en la final CON Ana (la COPA de arriba)
    fab = marcar_revividos(filas_de(rv)[0], [rv['texto']])
    # … y si vuelve en el equipo de OTRO (Beto pierde con Ana y aparece con Caro), sigue siendo revivido
    nr = dict(dr, texto=('# COPA\n`[ CUARTOS ]`\n⌞Ana⌝ ⌞Fer⌝ 🆚 ⌞Beto⌝ ⌞Gus⌝\n⌞Caro⌝ ⌞Hugo⌝ 🆚 ⌞Dani⌝ ⌞Ivan⌝\n'
                         '`[ FINAL ]`\n⌞Ana⌝ ⌞Fer⌝ 🆚 ⌞Caro⌝ ⌞Hugo⌝ ⌞Beto⌝\n🥇 CAMPEÓN: Ana + Fer'))
    fno = marcar_revividos(filas_de(nr)[0], [nr['texto']])
    pd = dict(dr, texto=dr['texto'].replace('# DRAFT KINGS', '# LA BELLA ARTE DE LA DESGRACIA VOL 6 PANDILLAS'))
    fpd = marcar_revividos(filas_de(pd)[0], [pd['texto']])
    # y con el formato sólo en el ANUNCIO (LA REDENCIÓN VOL.4: la llave no dice «pandillas», el anuncio sí)
    fpa = marcar_revividos(filas_de(rv)[0], [rv['texto']], formato=formato_de({'modalidad': 'Pandillas',
                                                                             'nombre': 'LA REDENCION VOL.4'}))
    wk = ('`[ CUARTOS ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n`[ SEMIFINALES ]`\n'
          '⌞Ana⌝ 🆚 ⌞Konan⌝\n`[ FINAL ]`\n⌞Konan⌝ 🆚 ⌞Caro⌝\n'
          'INVITADO DE HONOR: Konan\n🥇 CAMPEÓN: Konan')
    fw = marcar_walkins(filas_de(dict(h, texto=wk))[0], [wk])
    # la FFA WORLD CUP recortada: un filtro de tres por un lugar y los demás
    # directo a octavos; en cuartos, `MATI` pasa a escribirse `MATICERNA`
    wc = ('# FILTROS\n⌞VELATZ⌝ 🆚 ⌞DREXX⌝ 🆚 ⌞EZEE⌝\n# OCTAVOS\n'
          '⌞NC⌝ 🆚 ⌞FULLY⌝\n⌞SNOW⌝ 🆚 ⌞MAKMA⌝\n⌞YINN⌝ 🆚 ⌞PROVENZA⌝\n⌞MATI⌝ 🆚 ⌞MTZ⌝\n'
          '⌞SOL⌝ 🆚 ⌞NACIO⌝\n⌞SONETO⌝ 🆚 ⌞DXG⌝\n⌞ABYSSUS⌝ 🆚 ⌞MOLUSCO⌝\n⌞PICHULITA⌝ 🆚 ⌞EZEE⌝\n'
          '# CUARTOS\n⌞FULLY⌝ 🆚 ⌞SOL⌝\n⌞SNOW⌝ 🆚 ⌞DXG⌝\n⌞YINN⌝ 🆚 ⌞MOLUSCO⌝\n⌞EZEE⌝ 🆚 ⌞MATICERNA⌝\n'
          '# SEMIFINALES\n⌞FULLY⌝ 🆚 ⌞MOLUSCO⌝\n⌞SNOW⌝ 🆚 ⌞EZEE⌝\n# FINAL\n⌞FULLY⌝ 🆚 ⌞SNOW⌝\n'
          'CAMPEÓN: FULLY')
    fwc = marcar_walkins(filas_de(dict(h, texto=wc))[0], [wc])
    # la misma, con ZETA apareciendo en cuartos en lugar de MOLUSCO
    wc2 = wc.replace('⌞YINN⌝ 🆚 ⌞MOLUSCO⌝', '⌞YINN⌝ 🆚 ⌞ZETA⌝').replace(
        '⌞FULLY⌝ 🆚 ⌞MOLUSCO⌝', '⌞FULLY⌝ 🆚 ⌞ZETA⌝')
    fwc2 = marcar_walkins(filas_de(dict(h, texto=wc2))[0], [wc2])
    # 🔑 GG SANGRERAP #6 (FDS, #529, 26/10/2026), la llave de verdad: el «PLAY - OFF» es la previa de dos batallas por
    # dos lugares (`escuchar.PLAY_OFF`). Leído como octavos, los seis que entraron directo a cuartos eran «Walk-in 1» y
    # cobraban la mitad: NXUZ, OKAM, Vilca, Artezzy, CrisZJ y Leyenda
    w529 = ('╔══════════════════════╗\n                 GG SANGRERAP| #6\n╚══════════════════════╝\n\n'
            'PLAY - OFF | 4x4 - 4 entradas\n\n① [ Raizer🇵🇪 ] vs [ Teo 🇨🇴 ] \n'
            '② [ Tokio🇬🇩 ] vs [ giansito🇵🇪 ] vs [ Miniboy🇨🇱 ]\n\nCUARTOS DE FINAL | 8x8 -> tematica \n\n'
            '① [ Vilca 🇵🇪 ] vs [ sosa🇺🇾 ] \n② [ Artezzy 🇵🇪 ] vs [ Nxuz 🇵🇪 ] \n'
            '③ [ okam🇨🇷 ] vs [ Luck 🇵🇾 ]  vs [ Raizer🇵🇪 ]\n④ [ CrisZJ 🇵🇪 ] vs [ Leyenda.X5 🇦🇷 ] vs [ giansito🇵🇪 ]\n\n'
            'SEMIFINALES | MIN IDA Y VUELTA - 4x4 - 3 entradas\n\n① [ sosa 🇺🇾 ] vs [ Nxuz 🇵🇪 ] \n'
            '② [ okam🇨🇷 ] vs [ giansito🇵🇪 ] \n\nFINAL |\n① [ Nxuz 🇵🇪 ] vs [ giansito🇵🇪 ] \n\nTERCER LUGAR | \n'
            '① [ sosa 🇺🇾 ] vs [ okam🇨🇷 ]\n\n────────── RESULTADOS ──────────\n\nCAMPEÓN: [ giansito🇵🇪 ]\n'
            'SUBCAMPEÓN: [ Nxuz🇵🇪 ]\n🥉 [ sosa 🇺🇾 ]\n')
    fw529 = marcar_walkins(filas_de(dict(h, texto=w529))[0], [w529])
    # 👥 DUO STYLE 2 VS 2 EDICION 4 (DDS, #602, 10/10/2026), entera: «MARK Y TOBALSILLO» en cuartos es el «TOBALSILLO Y
    # MARK» de octavos escrito al revés (`escuchar._con_su_y()`). Leído como una persona salía «Walk-in 1» y el motor le
    # pagaba la mitad a cada uno. Y un nombre con « y » en una llave de uno contra uno sigue siendo un nombre
    fw602 = marcar_walkins(filas_de(dict(h, texto=E.LLAVE_602))[0], [E.LLAVE_602])
    # … y en la segunda pasada, después de ✅ Decidir, con el nombre ya corregido en las filas y no en el texto
    _f602 = filas_de(dict(h, texto=E.LLAVE_602))[0]
    for f in _f602:
        if f['ronda'] == 'cuartos':
            for c in ('ladoA', 'ladoB', 'ganador'):
                f[c] = (f.get(c) or '').replace('MARK Y TOBALSILLO', 'Mark98 Y TOBALSILLO')
    fw602b = marcar_walkins(_f602, [E.LLAVE_602])
    # … y con una fila de ✅ Decidir que escribe su equipo con coma, como `llaves_t1.json` («Dios, ICON»): con una coma a
    # la vista `con_y()` dice que las filas no son de una llave con « y », y lo dice el texto
    _f602 = filas_de(dict(h, texto=E.LLAVE_602))[0]
    for f in _f602:
        if f['ronda'] == 'octavos' and f['ganador'] == 'DIOS Y ICON':
            f['ladoA'] = f['ganador'] = 'Dios, ICON'
    fw602c = marcar_walkins(_f602, [E.LLAVE_602])
    wy = ('# OCTAVOS\n⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n⌞Eva⌝ 🆚 ⌞Fede⌝\n⌞Gus⌝ 🆚 ⌞Hugo⌝\n'
          '# CUARTOS\n⌞Ana⌝ 🆚 ⌞Caro⌝\n⌞Eva⌝ 🆚 ⌞JUAN Y PEDRO⌝\n# FINAL\n⌞Ana⌝ 🆚 ⌞Eva⌝\nCAMPEÓN: Ana')
    fwy = marcar_walkins(filas_de(dict(h, texto=wy))[0], [wy])
    # MARRUECOS EN VENTA V.1 recortada: octavos sólo con menciones, una
    # batalla de cuatro donde pasan dos (OKAM y PROVENZA)
    wm = ('# OCTAVOS\n[<@41>] 🆚 [<@42>] 🆚 [<@43>] 🆚 [<@44>]\n'
          '# CUARTOS\n[OKAM] 🆚 [PROVENZA]\n')

    def _fm():
        return [dict(ronda='octavos', ladoA='OKAM', ladoB='Jult', ganador='OKAM',
                     notas='triple (4 bandas, pasan 2)'),
                dict(ronda='octavos', ladoA='OKAM', ladoB='Sin Limites', ganador='OKAM',
                     notas='triple (4 bandas, pasan 2)'),
                dict(ronda='cuartos', ladoA='OKAM', ladoB='PROVENZA', ganador='OKAM',
                     notas='')]
    ids_w = {'41': ['Okam'], '42': ['Jult'], '43': ['Provenza'], '44': ['Sin Limites']}
    fwm, fwm0 = marcar_walkins(_fm(), [wm], ids_w), marcar_walkins(_fm(), [wm])
    # 🔑 LA MISMA PERSONA CON OTRO NOMBRE: la DOS GENERACIONES UN DESTINO VOL 2 recortada (FFA, 01/10/2026). Oasis
    # juega octavos como «Park-Ji Sung🇰🇷» y la semi como «Oasis🇨🇱». Quién es quién va de mentira y fijo —dos
    # «Sol» en la Lista, Oasis con su alias— para que la prueba no dependa de la Lista de hoy
    _sv_h = codigo_servidor(h.get('guild'))[0]
    _pers_antes, _sv_antes = _PERS[0], dict(_PERS_SV)
    _PERS[0] = ({'sol': {'id:1', 'id:2'}, 'oasis': {'id:9'}, 'parkjisung': {'id:9'}}, {'id:1', 'id:2', 'id:9'})
    _PERS_SV.clear()
    _PERS_SV[_sv_h] = {}
    try:
        _qt = personas(_sv_h)
        pj = ('# DOS GENERACIONES\n`[ OCTAVOS ]`\n⌞Soneto⌝ 🆚 ⌞ACH⌝\n'
              '⌞DXG🇲🇽⌝ 🆚 ⌞tito calderon 🇦🇷⌝ 🆚 ⌞Park-Ji Sung🇰🇷⌝\n'
              '`[ SEMIFINALES ]`\n⌞Soneto⌝ 🆚 ⌞Oasis🇨🇱⌝\nCAMPEÓN: Oasis🇨🇱')
        _oc = [b for b in E.resolver(pj, quien=_qt) if b[0] == 'OCTAVOS' and 'DXG🇲🇽' in b[1]]
        _oc0 = [b for b in E.resolver(pj) if b[0] == 'OCTAVOS' and 'DXG🇲🇽' in b[1]]
        fpj = marcar_walkins(filas_de(dict(h, texto=pj))[0], [pj], quien=_qt)
        # el que ya se llama Oasis en octavos es el Oasis de la semi: Park-Ji Sung no se lo lleva
        px = ('# OTRA\n`[ OCTAVOS ]`\n⌞Oasis🇨🇱⌝ 🆚 ⌞Beto⌝\n⌞Park-Ji Sung🇰🇷⌝ 🆚 ⌞Caro⌝\n'
              '`[ SEMIFINALES ]`\n⌞Oasis🇨🇱⌝ 🆚 ⌞Dani⌝\n')
        _ox = [b for b in E.resolver(px, quien=_qt) if b[0] == 'OCTAVOS' and 'Caro' in b[1]]
        _sol = personas(_sv_h)('Sol')
        # 🔑 la final sin campeón y su veredicto (POESÍA CRUDA, URBF, 01/10/2026)
        pc = ('# POESÍA CRUDA\n`[ SEMIFINALES ]`\n⌞PICHULAMC 🇦🇷⌝ 🆚 ⌞Júpiter 🇲🇽⌝\n⌞Riferian 🇵🇦⌝ 🆚 ⌞Kochi 🇨🇱⌝\n'
              '`[ FINAL ]`\n⌞PICHULAMC 🇦🇷⌝ 🆚 ⌞Riferian 🇵🇦⌝\n')
        _cu = '2026-10-02T00:30:00+00:00'
        _ver_antes = E._VER_BATALLAS[0]
        E._VER_BATALLAS[0] = [{'id': '1', 'sv': 'URBF', 'g': str(h.get('guild')), 'pub': 1790900887000,
                               'a': 'PICHULAMC 🇦🇷', 'b': 'Riferian 🇵🇦', 'ganador': 'PICHULAMC 🇦🇷', 'votos': '1–0'}]
        # ⚠️ sin mirar el ✅ Decidir de verdad (`ya_contestada()` lee datos/decisiones.json): la prueba no depende de él
        _ya_antes = globals()['ya_contestada']
        try:
            globals()['ya_contestada'] = lambda *a: None
            fpc, dpc, _s = filas_de(dict(h, texto=pc, cuando=_cu))
            # 🧑‍⚖️ y si la final ya la contestó alguien, esa respuesta manda (21/11/2026: el organizador dijo Riferian)
            globals()['ya_contestada'] = lambda *a: 'Riferian 🇵🇦'
            fpcd, dpcd, _s = filas_de(dict(h, texto=pc, cuando=_cu))
            globals()['ya_contestada'] = lambda *a: None
            # 🎟️ el cupo cedido (SNAKE INSIGNIA, #496, 21/10): tres jueces dan la semi a Kochi y a la final va Riferian
            _cc = {'id': '2', 'g': str(h.get('guild')), 'pub': 1790900887000, 'a': 'Kochi 🇨🇱', 'b': 'Riferian 🇵🇦',
                   'ganador': 'Kochi 🇨🇱', 'votos': '3–0', 'lec': E.VER_LECTOR}
            _pcc = pc + 'CAMPEÓN: Riferian 🇵🇦'

            def _ced(v, ya=None):
                E._VER_BATALLAS[0] = [v]
                globals()['ya_contestada'] = lambda *a: ya
                f = next(x for x in marcar_revividos(filas_de(dict(h, texto=_pcc, cuando=_cu))[0], [_pcc])
                         if x['ronda'].startswith('semi') and 'Kochi' in x['ladoA'] + x['ladoB'])
                globals()['ya_contestada'] = lambda *a: None
                return f['ganador'], f['notas']
            _cedidos = [_ced(_cc), _ced(dict(_cc, votos='1–0')), _ced(dict(_cc, lec=0)), _ced(dict(_cc, sup=True)),
                        _ced(_cc, 'Riferian 🇵🇦')]
            E._VER_BATALLAS[0] = []
            fpc0, dpc0, _s = filas_de(dict(h, texto=pc, cuando=_cu))
        finally:
            E._VER_BATALLAS[0] = _ver_antes
            globals()['ya_contestada'] = _ya_antes
        # 🔑 la llave como se jugó, de #votaciones, en lugar de la del organizador (DOS GENERACIONES VOL 2, recortada):
        # el organizador puso a ACH y un «pasan 2»; en #votaciones ACH no estaba y en el de tres pasó Six solo
        _org = ('# Dos Generaciones\n`[ OCTAVOS ]`\n⌞ACH⌝ 🆚 ⌞Yor⌝ 🆚 ⌞Soneto⌝\n⌞Kurlw⌝ 🆚 ⌞Abyssus⌝ 🆚 ⌞Six⌝\n'
                '`[ FINAL ]`\n⌞Soneto⌝ 🆚 ⌞Six⌝\nCAMPEÓN: Six')
        _t0 = 1790902998000
        _hv0 = dict(h, texto=_org, cuando=_iso_de(_t0 - 600000), editado=_iso_de(_t0 + 3600000), menciones={})

        def _fv(seg, tx):
            ms = _t0 + seg * 1000
            return {'id': str((ms - 1420070400000) << 22), 'canal': 'v', 'sv': 'FFA', 'g': str(h.get('guild')),
                    'autor': 'org', 'pub': ms, 'ed': ms, 'texto': tx}
        _rv = [_fv(0, '# [ OCTAVOS ]'), _fv(10, '⌞Yor⌝ 🆚 ⌞Soneto⌝'), _fv(20, 'Soneto'),
               _fv(30, '⌞Kurlw⌝ 🆚 ⌞Abyssus⌝ 🆚 ⌞Six⌝'), _fv(40, 'Six'), _fv(50, '# [ FINAL ]'),
               _fv(60, '⌞Soneto⌝ 🆚 ⌞Six⌝'), _fv(70, 'Six')]
        _lv = E.llaves_de_veredictos(_rv)
        _gv = {'llaves': [_hv0], 'plantel': plantel(_org, {})}
        _V = llave_de_veredictos_para(_gv, _lv)
        _fver = filas_de(hallazgo_de_veredicto(_V, _hv0), nombre='Dos Generaciones', fecha='01/10')[0] if _V else []
        # la de veredictos que empieza en la FINAL (a mitad del evento) no reemplaza a nada
        _V2 = llave_de_veredictos_para(_gv, E.llaves_de_veredictos(_rv[5:]))
        # 🔑 y la de #veredictos guardada sin el play-off del organizador (RANKED 2, #632, FDS, 13/11/2026, recortada):
        # sigue mandando, con la previa del organizador adelante
        _org_po = ('RANKED | #2\n\nPLAY-OFF - 4x4 - 4 entradas\n\n[ Sosatr ] vs [ Nxuz ] vs [ Dios ]\n\n'
                   'CUARTOS DE FINAL | 4x4\n\n[ Izaya ] vs [ Mcarepa ]\n[ Raizer ] vs [ Dios ]\n\nFINAL | 12x12\n'
                   '[ Mcarepa ] vs [ Dios ]\n\nCAMPEÓN: [ Dios ]')
        _hv_po = dict(_hv0, texto=_org_po)
        _rv_po = [_fv(0, '# CUARTOS'), _fv(10, '## IZAYA VS MCAREPA'), _fv(20, 'MCAREPA'), _fv(30, '## RAIZER VS DIOS'),
                  _fv(40, '### DIOS'), _fv(50, '# FINAL'), _fv(60, '## MCAREPA VS DIOS'), _fv(70, 'Dios')]
        _g_po = {'llaves': [_hv_po], 'plantel': plantel(_org_po, {})}
        _V_po = llave_de_veredictos_para(_g_po, E.llaves_de_veredictos(_rv_po))
        _f_po = filas_de(hallazgo_de_veredicto(_V_po, _hv_po), nombre='RANKED 2', fecha='13/11')[0] if _V_po else []
        _V_po2 = llave_de_veredictos_para(_g_po, E.llaves_de_veredictos(_rv_po[5:]))
        # 🔁 y con la réplica (RANKED 2, #632): la de tres del organizador, y en #veredictos `# REPLICA : RAIZER VS
        # DIOS` debajo. La leída hoy la funde; la guardada antes de la regla tenía el cuarto de más, y al cargarla se
        # funde igual (`escuchar.sin_replicas_guardadas()`, lo que hace `main()` con `ver_llaves`)
        _org_rp = _org_po.replace('[ Raizer ] vs [ Dios ]', "[ 4'C ] vs [ Raizer ] vs [ Dios ]")
        _hv_rp = dict(_hv0, texto=_org_rp)
        _rv_rp = [_fv(0, '# CUARTOS'), _fv(10, '## IZAYA VS MCAREPA'), _fv(20, 'MCAREPA'),
                  _fv(30, "## RAIZER VS DIOS VS 4'C"), _fv(38, '# REPLICA : RAIZER VS DIOS'), _fv(40, '### DIOS'),
                  _fv(50, '# FINAL'), _fv(60, '## MCAREPA VS DIOS'), _fv(70, 'Dios')]
        _g_rp = {'llaves': [_hv_rp], 'plantel': plantel(_org_rp, {})}
        _V_rp = (E.llaves_de_veredictos(_rv_rp) or [{}])[0]
        _V_rpg = dict(_V_rp, batallas=_V_rp['batallas'][:2] + [['CUARTOS', ['REPLICA : RAIZER', 'DIOS'], 'DIOS',
                                                                 'veredicto', []]] + _V_rp['batallas'][2:])

        def _filas_rp(V):
            V = llave_de_veredictos_para(_g_rp, [V])
            return filas_de(hallazgo_de_veredicto(V, _hv_rp), nombre='RANKED 2', fecha='13/11')[0] if V else []
        _f_rp, _f_rpg, _f_rpc = (_filas_rp(_V_rp), _filas_rp(E.sin_replicas_guardadas(_V_rpg)),
                                 _filas_rp(_V_rpg))

        def _par(org, filas_v):
            """(la de veredictos que se elige o None, el motivo, la llave de veredictos) de una llave y sus mensajes"""
            hv = dict(h, texto=org, cuando=_iso_de(_t0 - 600000), editado=_iso_de(_t0 + 3600000), menciones={})
            lv = E.llaves_de_veredictos([_fv(i * 10, t) for i, t in enumerate(filas_v)])
            mot = []
            return (llave_de_veredictos_para({'llaves': [hv], 'plantel': plantel(org, {})}, lv, motivo=mot),
                    mot, lv[0] if lv else None, {'llaves': [hv], 'plantel': plantel(org, {})}, lv)
        # 🔴 #556 «la palera del edi» (FFA, 01/11/2026): a la de #votaciones le faltan el octavo de seis y dos cuartos
        _o556 = ('# la palera del edi\n`[ OCTAVOS ]`\n⌞praiseriza⌝ 🆚 ⌞Millonari-O⌝ 🆚 ⌞Calíz⌝ 🆚 ⌞snow⌝\n'
                 '⌞lrs⌝ 🆚 ⌞lisen⌝ 🆚 ⌞makmah⌝ 🆚 ⌞Monet⌝ 🆚 ⌞Kravitz⌝ 🆚 ⌞geoka⌝\n'
                 '⌞Lizen⌝ 🆚 ⌞BLITZ⌝ 🆚 ⌞mr still ballin⌝\n⌞okam⌝ 🆚 ⌞nc⌝ 🆚 ⌞yinn⌝ 🆚 ⌞erian⌝\n'
                 '`[ CUARTOS ]`\n⌞BLITZ⌝ 🆚 ⌞praiseriza⌝\n⌞makmah⌝ 🆚 ⌞nc⌝\n⌞mr still ballin⌝ 🆚 ⌞snow⌝\n'
                 '⌞geoka⌝ 🆚 ⌞erian⌝\n`[ SEMIFINALES ]`\n⌞BLITZ⌝ 🆚 ⌞makmah⌝\n⌞mr still ballin⌝ 🆚 ⌞geoka⌝\n'
                 '`[ FINAL ]`\n⌞makmah⌝ 🆚 ⌞mr still ballin⌝\nCAMPEÓN: mr still ballin')
        _v556 = ['# [ OCTAVOS ]', '⌞MR STILL BALIN⌝ 🆚 ⌞BLITZ⌝ 🆚 ⌞LISEN⌝',
                 '⌞PRAISERIZAS⌝ 🆚 ⌞MILLONARIO⌝ 🆚 ⌞CALIZ⌝ 🆚 ⌞SNOW⌝', 'SNOW',
                 '⌞okam⌝ 🆚 ⌞nc⌝ 🆚 ⌞yinn⌝ 🆚 ⌞erian⌝', 'erian', '# [ CUARTOS ]', '⌞makmah⌝ 🆚 ⌞nc⌝', 'makmah',
                 '⌞geoka⌝ 🆚 ⌞erian⌝', 'geoka', '# [ SEMIFINALES ]', '⌞BLITZ⌝ 🆚 ⌞makmah⌝',
                 '⌞GEOKA⌝ 🆚 ⌞mr still ballin⌝', '# [ FINAL ]', '⌞MR STILL BALLIN⌝ 🆚 ⌞MAKMAH⌝', 'MR STILL BALLIN']
        _r556 = _par(_o556, _v556)
        # 🔴 #564 «Rayos y Centellas» (URBF, 03/11/2026): a la de #veredictos le falta la triple de Lizeninn
        _o564 = ('# Rayos y Centellas\n`[ CUARTOS ]`\n⌞O.E.P⌝ 🆚 ⌞Makmah⌝\n⌞Agus⌝ 🆚 ⌞Sebita⌝\n'
                 '⌞Familiafortunayexito⌝ 🆚 ⌞Lvel⌝\n⌞Miniboy⌝ 🆚 ⌞Dominik el disonantico⌝ 🆚 ⌞Lizeninn⌝\n'
                 '`[ SEMIFINALES ]`\n⌞Makmah⌝ 🆚 ⌞Sebita⌝\n⌞Familiafortunayexito⌝ 🆚 ⌞Lizeninn⌝\n'
                 '`[ FINAL ]`\n⌞Makmah⌝ 🆚 ⌞Lizeninn⌝\nCAMPEÓN: Makmah')
        _v564 = ['# [ CUARTOS ]', '⌞O.E.P⌝ 🆚 ⌞MAKMAH⌝', 'MAKMAH', '⌞AGUS⌝ 🆚 ⌞SEBITA⌝', 'SEBITA',
                 '⌞FAMILIAFORTUNAYEXITO⌝ 🆚 ⌞LVEL⌝', 'FAMILIAFORTUNAYEXITO', '# [ CUARTOS ]', '# [ SEMIFINALES ]',
                 '⌞MAKMAH⌝ 🆚 ⌞SEBITA⌝', 'MAKMAH', '⌞FAMILIAFORTUNAYEXITO⌝ 🆚 ⌞LIZENINN⌝', 'LIZENINN',
                 '# [ FINAL ]', '⌞MAKMAH⌝ 🆚 ⌞LIZENINN⌝', 'MAKMAH']
        _r564 = _par(_o564, _v564)
        # ✅ #632 RANKED 2 (FDS, 13/11/2026), como lo aprobó Dlx el 16/11 (5.65): la ① no se jugó —Izaya no se
        # presentó— y «REPLICA : RAIZER» es la réplica, no la cuarta batalla
        _o632 = ('# RANKED 2\n`[ CUARTOS ]`\n⌞Izaya⌝ 🆚 ⌞MCAREPA⌝\n⌞tomyhilfiger1312⌝ 🆚 ⌞CrisZJ⌝\n'
                 '⌞Artezzy⌝ 🆚 ⌞Araya⌝\n⌞4\'C⌝ 🆚 ⌞Raizer⌝ 🆚 ⌞Dios⌝\n`[ SEMIFINALES ]`\n'
                 '⌞MCAREPA⌝ 🆚 ⌞tomyhilfiger1312⌝\n⌞Artezzy⌝ 🆚 ⌞Dios⌝\n`[ FINAL ]`\n⌞tomyhilfiger1312⌝ 🆚 ⌞Dios⌝\n'
                 'CAMPEÓN: Dios')
        _v632 = ['# [ CUARTOS ]', '⌞RAIZER⌝ 🆚 ⌞DIOS⌝ 🆚 ⌞4´C⌝', '⌞REPLICA : RAIZER⌝ 🆚 ⌞DIOS⌝', 'DIOS',
                 '⌞CRAKERO⌝ 🆚 ⌞CRISZJ⌝', 'CRAKERO', '⌞SORAYA⌝ 🆚 ⌞ARTEZZY⌝', 'ARTEZZY', '# [ SEMIFINALES ]',
                 '⌞MC AREPA⌝ 🆚 ⌞CRAKERO⌝', 'CRAKERO', '⌞ARTEZZY⌝ 🆚 ⌞DIOS⌝', 'DIOS', '# [ FINAL ]',
                 '⌞DIOS⌝ 🆚 ⌞CRAKERO⌝', 'DIOS']
        _r632 = _par(_o632, _v632)
        # ⚖️ y la que dice OTRA cosa: le falta una de tres que se jugó y trae un tercer puesto que el organizador no
        _odos = ('# DOS\n`[ CUARTOS ]`\n⌞Anita⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n⌞Evaristo⌝ 🆚 ⌞Fito⌝\n'
                 '⌞Gabo⌝ 🆚 ⌞Hugo⌝ 🆚 ⌞Ines⌝\n`[ SEMIFINALES ]`\n⌞Anita⌝ 🆚 ⌞Caro⌝\n⌞Evaristo⌝ 🆚 ⌞Gabo⌝\n'
                 '`[ FINAL ]`\n⌞Anita⌝ 🆚 ⌞Evaristo⌝\nCAMPEÓN: Anita')
        _vdos = ['# [ CUARTOS ]', '⌞Anita⌝ 🆚 ⌞Beto⌝', 'Anita', '⌞Caro⌝ 🆚 ⌞Dani⌝', 'Caro', '⌞Evaristo⌝ 🆚 ⌞Fito⌝',
                 'Evaristo', '# [ SEMIFINALES ]', '⌞Anita⌝ 🆚 ⌞Caro⌝', 'Anita', '⌞Evaristo⌝ 🆚 ⌞Gabo⌝', 'Evaristo',
                 '# [ TERCER LUGAR ]', '⌞Caro⌝ 🆚 ⌞Gabo⌝', 'Caro', '# [ FINAL ]', '⌞Anita⌝ 🆚 ⌞Evaristo⌝', 'Anita']
        _rdos = _par(_odos, _vdos)
        # ⚠️ y la réplica no completa el 75 % de la 1.ª ronda: dos cuartos y una réplica no son tres de cuatro
        _orep = ('# REP\n`[ CUARTOS ]`\n⌞Anita⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n⌞Evaristo⌝ 🆚 ⌞Fito⌝\n⌞Gabo⌝ 🆚 ⌞Hugo⌝\n'
                 '`[ SEMIFINALES ]`\n⌞Anita⌝ 🆚 ⌞Caro⌝\n⌞Evaristo⌝ 🆚 ⌞Gabo⌝\n`[ FINAL ]`\n⌞Anita⌝ 🆚 ⌞Evaristo⌝\n'
                 'CAMPEÓN: Anita')
        _rrep = _par(_orep, ['# [ CUARTOS ]', '⌞Anita⌝ 🆚 ⌞Beto⌝', '⌞REPLICA : Anita⌝ 🆚 ⌞Beto⌝', 'Anita',
                             '⌞Caro⌝ 🆚 ⌞Dani⌝', 'Caro', '# [ SEMIFINALES ]', '⌞Anita⌝ 🆚 ⌞Caro⌝', 'Anita',
                             '⌞Evaristo⌝ 🆚 ⌞Gabo⌝', 'Evaristo', '# [ FINAL ]', '⌞Anita⌝ 🆚 ⌞Evaristo⌝', 'Anita'])
        # ⚠️ y la réplica tampoco es una batalla DE MÁS al emparejar (20/11/2026): a ésta le falta la de tres de los
        # cuartos, que se jugó, y trae una réplica de la de Anita. Recortada y no «dos»: si la réplica contara, sobraría
        # una batalla y el evento entero esperaría a Dlx
        _rrp = _par(_odos, ['# [ CUARTOS ]', '⌞Anita⌝ 🆚 ⌞Beto⌝', '⌞REPLICA : Anita⌝ 🆚 ⌞Beto⌝', 'Anita',
                            '⌞Caro⌝ 🆚 ⌞Dani⌝', 'Caro', '⌞Evaristo⌝ 🆚 ⌞Fito⌝', 'Evaristo', '# [ SEMIFINALES ]',
                            '⌞Anita⌝ 🆚 ⌞Caro⌝', 'Anita', '⌞Evaristo⌝ 🆚 ⌞Gabo⌝', 'Evaristo', '# [ FINAL ]',
                            '⌞Anita⌝ 🆚 ⌞Evaristo⌝', 'Anita'])
        _eldos = (llave_de_veredictos_para(_rdos[3], _rdos[4], elegida='veredictos'),
                  llave_de_veredictos_para(_rdos[3], _rdos[4], motivo=[], elegida='organizador'),
                  llave_de_veredictos_para(_rdos[3], _rdos[4], elegida=lambda: 'veredictos'))
        # 🔑 «ronda siguiente» con los nombres ya anotados (#556: «MR STILL BALIN» en el octavo y «mr still ballin» en
        # la semi): con la inscripción pasan los dos del de tres; sin ella, BLITZ solo (la prueba mide algo). La de
        # cuatro con voto no se toca: erian ganó y nc es revivido
        _vrs = E.llaves_de_veredictos([_fv(i * 10, t) for i, t in enumerate(_v556)])[0]
        _ins = ['mr still ballin 🇳🇴', 'BLITZ 🇮🇱', 'erian', 'nc', 'makmah', 'geoka']
        # 🪪 sin el AKA que llegó el 26/11 («MR STILL BALIN» -> Over, del ciclo): con él, el nombre del octavo ya es alguien,
        # la canonización no lo toca (regla 2) y la prueba no mide la regla. Los dos son Over para el motor igual
        _ep556 = E._PERSONAS[0]
        E._PERSONAS[0] = set(E._personas()) - {'mrstillbalin'}
        try:
            _hrs = hallazgo_de_veredicto(_vrs, _hv0, conocidos=_ins)
        finally:
            E._PERSONAS[0] = _ep556
        _hrs0 = hallazgo_de_veredicto(_vrs, _hv0)
        _oct = lambda hh, x: next((b for b in hh['res'] if b[0] == 'OCTAVOS' and x in b[1]), None)   # noqa: E731
        # 🔑 un nombre de dos letras vale sólo si Dlx dijo de quién es: «za» es Provenza (`_cortos_a_mano()`)
        _PERS[0] = ({'za': {'id:5'}, 'provenzal': {'id:5'}, 'zz': {'id:6'}}, {'id:5', 'id:6'})
        _CORTOS[0] = {'za'}
        _za = (personas(_sv_h)('za'), personas(_sv_h)('zz'))
        _PERS[0] = ({}, set())
        fpj0 = marcar_walkins(filas_de(dict(h, texto=pj))[0], [pj], quien=personas(_sv_h))
    finally:
        _PERS[0] = _pers_antes
        _CORTOS[0] = None
        _PERS_SV.clear()
        _PERS_SV.update(_sv_antes)
    # 🔤 UN TIPEO DE SU PROPIO NOMBRE (la auditoría de los lectores, punto 30, 19/11/2026): @fobosrap17 se anotó «PHOBOS
    # 🇲🇽» el 11 y el 13/11 y «Phobia 🇲🇽» el 10/11 en FFA, y la cuenta de DARK ANGEL «Infected🇨🇴» en FFA y LKR y
    # «Incfected🇨🇴» en DDS. Las inscripciones y las cuentas son las de verdad; el resguardo, el de `decidir`.
    # ⚠️ LOS SERVIDORES ESTÁN JUNTADOS A PROPÓSITO (revisión del punto 30, 20/11/2026): acá van todas en FFA para que la
    # grafía nueva tenga con qué jugar. En los datos de verdad, por servidor, la regla de siempre ya le daba «infected» a
    # esa cuenta en FFA, ACAD, DDF y LKR, y `personas()` no se la da porque choca con Infecte por AKAs
    import decidir as _D30
    _i30 = [{'servidor': 'FFA', 'texto': 'PHOBOS 🇲🇽', 'discord_id': '721593404726968451'},
            {'servidor': 'FFA', 'texto': 'PHOBOS 🇲🇽', 'discord_id': '721593404726968451'},
            {'servidor': 'FFA', 'texto': 'Phobia 🇲🇽', 'discord_id': '721593404726968451'},
            {'servidor': 'FFA', 'texto': 'Infected🇨🇴', 'discord_id': '1451400270264274944'},
            {'servidor': 'FFA', 'texto': 'Infected🇨🇴', 'discord_id': '1451400270264274944'},
            {'servidor': 'FFA', 'texto': 'Incfected🇨🇴', 'discord_id': '1451400270264274944'},
            {'servidor': 'FFA', 'texto': 'Player 🇻🇪', 'discord_id': '7'}, {'servidor': 'FFA', 'texto': 'Steven', 'discord_id': '7'}]
    _r30 = (_D30.duenos_de([{'raw': 'Infecte', 'discord_id': '1174409397397631030'}], {'Infected': 'Infecte'},
                           norm_=E.norm), {}, {})
    _s30, _b30 = inscripciones_solas_de(_i30, 'FFA', _D30, _r30)
    _s30b, _b30b = inscripciones_solas_de(_i30, 'FFA', _D30, ({}, {}, {}))
    # 🔤 Y LO QUE LLEGA POR EL RESGUARDO (revisión del punto 30, 20/11/2026): la de MAT MC se anota «Mato 🇧🇴» y «Matito
    # 🇧🇴» en FDS, y en el historial OTRA cuenta (702969188121313352) se anotó «Matito»; la otra cuenta de Shadow, que
    # escribe su nombre, no es «otra» (`hermanas`); y la de Soulb, «Ojitos/ojos melancólicos 🇨🇱» en CH, anota en FFA a
    # Abel y Animus: por servidor parecía una grafía, con todos los servidores —como `decidir`— no lo es
    _i30m = [{'servidor': 'FDS', 'texto': 'Mato 🇧🇴', 'discord_id': '1555731451180482560'},
             {'servidor': 'FDS', 'texto': 'Matito 🇧🇴', 'discord_id': '1555731451180482560'}]
    _s30m = inscripciones_solas_de(_i30m, 'FDS', _D30, ({}, {'matito': {'702969188121313352'}}, {}))[0]
    _s30m0 = inscripciones_solas_de(_i30m, 'FDS', _D30, ({}, {}, {}))[0]
    _i30h = [{'servidor': 'LKR', 'texto': 'Shadoww', 'discord_id': '1548906948307451906'},
             {'servidor': 'LKR', 'texto': 'Shadow', 'discord_id': '1548906948307451906'},
             {'servidor': 'LKR', 'texto': 'Shadou', 'discord_id': '1548906948307451906'}]
    _s30h = inscripciones_solas_de(_i30h, 'LKR', _D30, ({}, {'shadou': {'1461433944237936829'}},
                                                        {'1548906948307451906': {'1461433944237936829'}}))[0]
    _s30h0 = inscripciones_solas_de(_i30h, 'LKR', _D30, ({}, {'shadou': {'1461433944237936829'}}, {}))[0]
    _i30s = [{'servidor': 'CH', 'texto': 'Ojitos melancólicos 🇨🇱', 'discord_id': '645308964141137952'},
             {'servidor': 'CH', 'texto': 'ojos melancólicos 🇨🇱', 'discord_id': '645308964141137952'}]
    _s30s0 = inscripciones_solas_de(_i30s, 'CH', _D30, ({}, {}, {}))[0]
    _s30s = inscripciones_solas_de(_i30s + [{'servidor': 'FFA', 'texto': 'Abel 🇦🇷', 'discord_id': '645308964141137952'},
                                            {'servidor': 'FFA', 'texto': 'Animus 🇨🇱', 'discord_id': '645308964141137952'}],
                                   'CH', _D30, ({}, {}, {}))[0]
    _pers30 = (_PERS[0], dict(_PERS_SV), dict(_PERS_SV_B))
    _PERS[0] = ({}, set())
    _PERS_SV['FFA'], _PERS_SV_B['FFA'] = _s30, _b30
    try:
        _q30 = personas('FFA')
        _q30 = (_q30('PHOBOS 🇲🇽'), _q30('Phobia'), _q30('PHOBOS 🇵🇪'))
    finally:
        _PERS[0] = _pers30[0]
        _PERS_SV.clear()
        _PERS_SV.update(_pers30[1])
        _PERS_SV_B.clear()
        _PERS_SV_B.update(_pers30[2])
    # las llaves de broma: A publicó en la pre-temporada, B una que se cargó
    # (su mensaje está en los links) y C una que nunca se cargó
    _hb = [{'autor_id': 'A1', 'autor': 'viejo', 'cuando': '2026-09-10T02:00:00+00:00', 'msg_id': '11'},
           {'autor_id': 'B2', 'autor': 'organiza', 'cuando': '2026-09-25T02:00:00+00:00', 'msg_id': '22'},
           {'autor_id': 'C3', 'autor': 'troll', 'cuando': '2026-09-30T02:00:00+00:00', 'msg_id': '33'}]
    _con = {huella_autor(_hb[0]), huella_autor(_hb[1])}
    # la llave sin título y su anuncio: la KISS OF SHINIGAMI de FFA, 02/10/2026 (anuncio 5:33 PM, llave 5:46 PM)
    _ffa = '1468472442925092958'
    _gk = {'llaves': [{'autor_id': 'G4', 'autor': 'gocho444.', 'guild': _ffa, 'msg_id': '44',
                       'cuando': '2026-10-02T21:46:00+00:00'}]}
    _ak = {'nombre': 'KISS OF SHINIGAMI', 'servidor': 'FFA', 'msg_id': 'K1', 'cuando': '2026-10-02T21:33:06',
           'horario': '20-30 m', 'autor_h': huella_autor({'autor_id': 'G4'})}
    _ak2 = {'nombre': 'OTRA COMPE', 'servidor': 'FFA', 'msg_id': 'K2', 'cuando': '2026-10-02T21:40:00',
            'horario': '', 'autor_h': huella_autor({'autor_id': 'Z9'})}
    _aviejo = {'nombre': 'LA DE LA MAÑANA', 'servidor': 'FFA', 'msg_id': 'K3', 'cuando': '2026-10-02T12:00:00',
               'horario': ''}
    _aotro = dict(_ak, servidor='SR', msg_id='K4')
    # la clave con que ✅ Decidir busca un nombre: sin bandera y sin signos
    _nn = lambda x: ''.join(c for c in __import__('unicodedata').normalize(   # noqa: E731
        'NFKD', re.sub('[\U0001F1E6-\U0001F1FF]', '', x)) if c.isalnum()).lower()
    # el equipo con UN nombre en un 2VS2 (TEAM VENECIA, Dlx 29/09/2026)
    _teq = ('# CUARTOS\n[JOTA P + IGUANA] VS [TEAM VENECIA]\n[DOS + PIYI] VS [SOUL B + CHAR]\n'
            '[PARIA + PRRR] VS [VANDU + MAKMA]\n[ELSOLAR + METO] VS [SNOW + NC]\n')

    def _feq():
        return [{'evento': 'X 2VS2', 'servidor': 'FFA', 'fecha': '28/09', 'ronda': 'cuartos',
                 'ladoA': 'JOTA P + IGUANA', 'ladoB': 'TEAM VENECIA', 'ganador': 'TEAM VENECIA',
                 'notas': ''}]
    _nada = lambda *a: None                               # noqa: E731
    _cu = '2026-09-29T01:53:58+00:00'
    _eq_sin, _eq_sin_i = marcar_equipos(_feq(), [_teq], cuando=_cu, inscripciones=[], decidir=_nada)
    _eq_con, _ = marcar_equipos(_feq(), [_teq], cuando=_cu, decidir=_nada, inscripciones=[
        {'servidor': 'FFA', 'texto': 'Team Venecia 🇲🇦🔥(RUDO+TITO)', 'cuando': '2026-09-28T23:00:00'}])
    _eq_vieja, _ = marcar_equipos(_feq(), [_teq], cuando=_cu, decidir=_nada, inscripciones=[
        {'servidor': 'FFA', 'texto': 'Team Venecia (RUDO+TITO)', 'cuando': '2026-09-25T19:00:00'}])
    _eq_choca, _eq_choca_i = marcar_equipos(_feq(), [_teq], cuando=_cu, decidir=_nada, inscripciones=[
        {'servidor': 'FFA', 'texto': 'TEAM VENECIA: Paria + Prrr', 'cuando': '2026-09-28T23:00:00'}])
    _eq_dec, _ = marcar_equipos(_feq(), [_teq], cuando=_cu, inscripciones=[],
                                decidir=lambda ev, sv, fe, n: ['Uno', 'Dos'] if E.norm(n) == 'teamvenecia' else None)
    # 🔑 y en un MULTIVERSE, donde el formato no dice nada: lo decidido se mira en cualquier lado (qcyo rapeen 2, #497)
    _eq_mix, _eq_mix_i = marcar_equipos(
        [{'evento': 'qcyo rapeen 2', 'servidor': 'FFA', 'fecha': '21/10', 'ronda': 'final', 'ladoA': 'Ed, Edd y Eddy 🇻🇪',
          'ladoB': 'Six', 'ganador': 'Ed, Edd y Eddy 🇻🇪', 'notas': ''}],
        ['# FINAL\n[Ed, Edd y Eddy🇻🇪] 🆚 [Six]\n'], cuando=_cu, inscripciones=[],
        decidir=lambda ev, sv, fe, n: ['Provenza', 'Tam', 'Tenor'] if E.norm(n) == 'ededdyeddy' else None)
    # 🏆 #512 (FREESTYLE FOR ALL ESPECIAL 1800 2v2, FFA, 24/10/2026): el campeón «EL TERROR DE TU WA 🇦🇷» se había
    # anotado 45 minutos antes desde la cuenta de BNA, y «LOS LAPICES DEL EXAMEN CHUNIN» como «(geoka+nc)» con NC
    # jugando además con Lukas. Las dos inscripciones tal cual (`datos/anuncios.json`) y la primera ronda de la llave
    _i512 = [{'servidor': 'FFA', 'texto': '(El terror de tu waa) bna🇦🇫 + neo🇦🇫',
              'cuando': '2026-10-25T00:03:28'},
             {'servidor': 'FFA', 'texto': 'los lapices del examen chunin(geoka+nc🇰🇷🇰🇷)',
              'cuando': '2026-10-25T00:02:23'}]
    _t512 = ('# OCTAVOS\n[MATUK 🇦🇷 + Six] VS [Makmah + Paria]\n[EL TERROR DE TU WA 🇦🇷] VS [Jeisy + Apolo]\n'
             '[Zack🇺🇸 + Cody🇺🇸] VS [Teito + NILS]\n[NXUZ + BENJI 🇵🇪] VS [LOS LAPICES DEL EXAMEN CHUNIN 🇦🇷]\n'
             '[Marto AR + Guess] VS [Lizeninn + Molusco]\n[PichulaMc + Bull12r] VS [LRS + AKKAMARU 🇪🇸]\n'
             '[NC + Lukas] VS [BastyRetro + GGWAN]\n[Colo el rojito + Dynoco] VS [Artezzy + Soneto]\n'
             '# FINAL\n[EL TERROR DE TU WA 🇦🇷] VS [Six + MATUK 🇦🇷]\n')

    _b512 = ({'ronda': 'octavos', 'ladoA': 'NXUZ + BENJI 🇵🇪', 'ladoB': 'LOS LAPICES DEL EXAMEN CHUNIN 🇦🇷',
              'ganador': 'NXUZ + BENJI 🇵🇪'},
             {'ronda': 'final', 'ladoA': 'EL TERROR DE TU WA 🇦🇷', 'ladoB': 'Six + MATUK 🇦🇷',
              'ganador': 'EL TERROR DE TU WA 🇦🇷'})

    def _f512():
        return [dict(evento='FREESTYLE FOR ALL ESPECIAL 1800 2v2', servidor='FFA', fecha='24/10', notas='', **x)
                for x in _b512]
    _cu512 = '2026-10-25T00:48:12+00:00'
    _e512, _e512_i = marcar_equipos(_f512(), [_t512], cuando=_cu512, inscripciones=_i512, decidir=_nada)
    # y lo que el parecido NO junta: otro número es otro equipo, y dos parecidos con gente distinta no se eligen
    _i_num = integrantes_inscritos('LOS PIBES 1', 'FFA', inscripciones=[
        {'servidor': 'FFA', 'texto': 'LOS PIBES 2 (ANA+BETO)'}])
    _i_dos = integrantes_inscritos('EL TERROR DE TU WA', 'FFA', inscripciones=[
        {'servidor': 'FFA', 'texto': '(El terror de tu waa) bna + neo'},
        {'servidor': 'FFA', 'texto': 'El terror de tu wah (Six + Matuk)'}])
    # «(Nxuz + tayo)🇵🇪» (DDS, 22/10/2026) es una pareja anotada, no un equipo con nombre: no nombra a nadie afuera
    _i_nx = integrantes_inscritos('Nxuz + tayo', 'DDS', inscripciones=[{'servidor': 'DDS', 'texto': '(Nxuz + tayo)🇵🇪'}])
    # ➖ LA PAREJA ESCRITA CON GUION (19/11/2026). #492 (LA ISLA DE OKINAWA V.2, FFA, 19/10): «223🇦🇹-LIBERIA🇦🇪» —«223»
    # es Six en FFA (`por_servidor`)— perdió la semi con Andres + Tam y quedaba «Sin integrantes». La llave, rehecha con
    # las batallas de `datos/llaves_t1.json` (el texto ya no está en la lectura guardada).
    # 🔀 JUNTADO CON MAIN EL 01/12/2026: desde «PANCHOK-DLX-MAURO» (a604e6332) la LECTURA ya parte el guion de una ronda
    # de equipos (`escuchar._equipos_con_guiones()`), así que la fila llega «223🇦🇹 + LIBERIA🇦🇪» y no como un equipo con
    # nombre. Manda esa regla, que es la más nueva y la medida: `integrantes_por_guion()` queda de respaldo para el
    # equipo con nombre que la lectura deja entero. Las filas de estos casos son las que lee hoy `rondas_de()`
    _t492 = ('# CUARTOS\n[Snow + Velatz] VS [Luz + Dyzz] VS [Makmah + Molusco]\n'
             '[Andres + Tam] VS [Millonari-O + Zaik 🇪🇸] VS [DarnBless + Under] VS [Tenor + Provenza]\n'
             '[223🇦🇹-LIBERIA🇦🇪] VS [Drexx + Adriagner] VS [PichulaMc + Delux] VS [Calíz + VALLES-T]\n'
             '# SEMIFINALES\n[Snow + PichulaMc] VS [NC + Snake]\n[Andres + Tam] VS [223🇦🇹-LIBERIA🇦🇪]\n'
             '# FINAL\n[Snow + PichulaMc] VS [Andres + Tam]\n')

    def _semi492(t):
        return [r for r in E.rondas_de(t) if r[0] == 'SEMIFINALES'][0][1][1][1]

    def _f492(t=_t492):
        return [{'evento': 'LA ISLA DE OKINAWA V.2', 'servidor': 'FFA', 'fecha': '19/10', 'ronda': 'semifinales',
                 'ladoA': 'Andres + Tam', 'ladoB': _semi492(t), 'ganador': 'Andres + Tam', 'notas': ''}]
    _e492, _e492_i = marcar_equipos(_f492(), [_t492], cuando='2026-10-19T23:00:00+00:00', inscripciones=[],
                                    decidir=_nada)
    _e492 = otro_en_servidor(_e492, 'FFA')
    # … y aunque Liberia juegue además en otro lado de la llave, o la pareja sea de TRES en un 2v2, la lectura la parte
    # igual: es la regla de main (cada pieza un nombre y la ronda de equipos), y la que se queda
    _t492o = _t492.replace('[Luz + Dyzz]', '[Liberia + Dyzz]')
    _t492t = _t492.replace('223🇦🇹-LIBERIA🇦🇪', 'Liberia-Konan-Axinu')
    # 🔀 y lo que entra DESPUÉS del último `otro_en_servidor()` —la final marcada en la llave o la de ✅ Decidir, y una
    # batalla de «nadie siguió»— con sus equipos marcados y los nombres de ESE servidor (`lo_sumado_con_equipos()`,
    # 20/11/2026): una final de FFA decidida a mano, «223🇦🇹-LIBERIA🇦🇪» contra «Snow + PichulaMc», tiene que cobrarla
    # Six y no un «223🇦🇹» que no es nadie
    _b_g = {'evento': 'PRUEBA GUION', 'servidor': 'FFA', 'fecha': '19/10', 'participantes': 16}
    _lei_g = [dict(_b_g, ronda='semifinales', ladoA='Snow + PichulaMc', ladoB='NC + Snake', ganador='Snow + PichulaMc',
                   notas='')]
    _p_g = _semi492(_t492)
    _sum_g = [dict(_b_g, ronda='final', ladoA=_p_g, ladoB='Snow + PichulaMc', ganador=_p_g,
                   notas='final: ✅ Decidir'),
              dict(_b_g, ronda='semifinales', ladoA=_p_g, ladoB='Andres + Tam', ganador='',
                   notas='cobra: %s; cobra: Andres + Tam; nadie siguió: ✅ Decidir' % _p_g)]
    _inf_g = []
    _s_g = lo_sumado_con_equipos([dict(f) for f in _lei_g + _sum_g], len(_lei_g), [_t492], '2026-10-19T23:00:00+00:00',
                                 _inf_g, sv='FFA', inscripciones=[], decidir=_nada)
    _s_g0 = lo_sumado_con_equipos([dict(f) for f in _lei_g], len(_lei_g), [_t492], '2026-10-19T23:00:00+00:00', [],
                                  sv='FFA', inscripciones=[], decidir=_nada)
    # 🥈 #621 (2v2 1, FDS, 25/09): la semi sin final (R26) entra DESPUÉS de marcar lo leído, con el lado de la llave
    _t621 = ('SEMIFINALES | 4x4 - 8x8 libre\n'
             '① [ Cinexfilo 🇻🇪 + Mato 🇵🇪  ] vs [ Habraham 🇭🇳 + raizer 🇵🇪  ]\n'
             '② [ Vilca 🇵🇪 + Artezzy 🇵🇪  ] vs [ last  🏳️‍⚧️ - Leyenda x5 🇦🇷:   ]\n'
             'TERCER LUGAR | 4x4\n1    [ Cinexfilo 🇻🇪 + Mato 🇵🇪 ] vs [ Vilca 🇵🇪 + Artezzy 🇵🇪 ]\n')
    _l621 = 'last 🏳️‍⚧️ - Leyenda x5 🇦🇷:'
    _b621 = {'evento': '2v2 1', 'servidor': 'FDS', 'fecha': '25/09', 'participantes': 9}

    def _r621(t):
        f, _d, _ok = con_campeon([dict(_b621, ronda='semifinales', ladoA='Habraham 🇭🇳 + raizer 🇵🇪',
                                       ladoB='Cinexfilo 🇻🇪 + Mato 🇵🇪', ganador='Habraham 🇭🇳 + raizer 🇵🇪', notas='')],
                                 [('2v2 1', 'SEMIFINALES', 'x', 'x', ['Vilca 🇵🇪 + Artezzy 🇵🇪', t])],
                                 {'ganador': '(sin campeón)', 'sin_final': True, 'ronda': 'semifinal',
                                  'batallas': [['Vilca 🇵🇪 + Artezzy 🇵🇪', t]]}, _b621)
        inf, tx, cu = [], [_t621.replace('last  🏳️‍⚧️ - Leyenda x5 🇦🇷:', t)], '2026-09-26T01:25:16+00:00'
        f = equipos_de_lo_decidido(f, tx, cu, inf, inscripciones=[], decidir=_nada)
        # y otra vez, como corre en el ciclo (lo leído y lo decidido): no cambia nada ni se anota dos veces
        f2 = equipos_de_lo_decidido([dict(x) for x in f], tx, cu, inf, inscripciones=[], decidir=_nada)
        return f, inf, f2 == f
    # la pareja como la lee hoy `rondas_de()` (la regla de main: ver arriba, #492)
    _l621m = [r for r in E.rondas_de(_t621) if r[0] == 'SEMIFINALES'][0][1][1][1]
    _e621, _e621_i, _e621_igual = _r621(_l621m)
    _e621s, _e621s_i, _e621s_igual = _r621('TEAM VENECIA')
    # 🔑 la inscripción y la llave nombran a la misma persona de dos formas («Hinjkybesuk» es BNA: Dlx, 12/10/2026, y
    # así se anotó en #449): la inscripción dice «BNA + Rudo» y la llave pone a «HINJKYBESUK» en otro lado. Se tiene que
    # seguir viendo: por persona, no por cómo quedó escrito
    _e_aka, _e_aka_i = marcar_equipos(_feq(), [_teq.replace('[SNOW + NC]', '[HINJKYBESUK + NC]')], cuando=_cu,
                                      decidir=_nada, inscripciones=[
                                          {'servidor': 'FFA', 'texto': 'TEAM VENECIA: BNA + Rudo',
                                           'cuando': '2026-09-28T23:00:00'}])
    # 🔴 GUARDIA (20/11/2026): los integrantes de una inscripción van COMO LOS ESCRIBIERON, y las dos reglas de Dlx que
    # leen el nombre así —`otro_en_servidor()` (03/10) y `por_bandera()` (12/11)— los siguen encontrando. Con la
    # cadena entera, como en el ciclo: en FFA «CARLOS🇪🇨» es Carlosss, y en DDF «AGUSTIN» es EIDP. Pasarlos antes a su
    # nombre de la Lista los dejaba en Carlos 🇲🇽 y en Agus
    def _guardia(sv, insc):
        _t = ('# CUARTOS\n[LOS PROBADOS] VS [Ana + Beto]\n[Caro + Dani] VS [Eze + Fer]\n'
              '# FINAL\n[LOS PROBADOS] VS [Caro + Dani]\n')
        _f = [{'evento': 'PRUEBA GUARDIA', 'servidor': sv, 'fecha': '01/11', 'ronda': 'final', 'ladoA': 'LOS PROBADOS',
               'ladoB': 'Caro + Dani', 'ganador': 'LOS PROBADOS', 'notas': ''}]
        _f, _ = marcar_equipos(_f, [_t], cuando='2026-11-02T01:00:00+00:00', decidir=_nada, inscripciones=[
            {'servidor': sv, 'texto': insc, 'cuando': '2026-11-02T00:10:00'}])
        return por_bandera(otro_en_evento(otro_en_servidor(_f, sv)))[0]['ganador']
    _g_ffa = _guardia('FFA', 'LOS PROBADOS (CARLOS🇪🇨 + Tito)')
    _g_ddf = _guardia('DDF', 'LOS PROBADOS (AGUSTIN + Tito)')
    # 👯 y el parecido no le da a un equipo la inscripción de OTRO equipo de la misma llave: «LOS INVENCIBLES» se anotó
    # como Juan + Pedro y «LAS INVENCIBLES» no tiene inscripción (se parecen 0,929)
    _tin = ('# CUARTOS\n[LOS INVENCIBLES] VS [Ana + Beto]\n[LAS INVENCIBLES] VS [Caro + Dani]\n'
            '[Gus + Hugo] VS [Ines + Juli]\n[Kiko + Leo] VS [Mia + Nico]\n'
            '# FINAL\n[LOS INVENCIBLES] VS [LAS INVENCIBLES]\n')
    _e_inv, _e_inv_i = marcar_equipos(
        [{'evento': 'PRUEBA INV', 'servidor': 'FFA', 'fecha': '01/11', 'ronda': 'final', 'ladoA': 'LOS INVENCIBLES',
          'ladoB': 'LAS INVENCIBLES', 'ganador': 'LOS INVENCIBLES', 'notas': ''}],
        [_tin], cuando='2026-11-02T01:00:00+00:00', decidir=_nada,
        inscripciones=[{'servidor': 'FFA', 'texto': 'LOS INVENCIBLES (Juan + Pedro)', 'cuando': '2026-11-02T00:10:00'}])
    # ✂️ y un nombre corto sólo vale igual: «DUO (A+B)» no es la inscripción de «DUOS» (se parecen 0,857)
    _i_duo = integrantes_inscritos('DUOS', 'FFA', inscripciones=[{'servidor': 'FFA', 'texto': 'DUO (Ana+Beto)'}])
    _pv = E._PERSONAS[0]
    E._PERSONAS[0] = {'teamvenecia'}            # como si fuera alguien del padrón
    try:
        _eq_per, _eq_per_i = marcar_equipos(_feq(), [_teq], cuando=_cu, inscripciones=[],
                                            decidir=_nada)
    finally:
        E._PERSONAS[0] = _pv
    # quien ganó su ronda y no siguió, con la decisión de Dlx (Geoka en la DOS GENERACIONES VOL 2, 02/10/2026: «B»)
    _fc = [{'evento': 'DOS GEN', 'servidor': 'FFA', 'fecha': '01/10', 'ronda': 'octavos', 'ladoA': 'Arez 🇪🇨',
            'ladoB': 'Geoka 🇦🇷', 'ganador': 'Geoka 🇦🇷', 'notas': 'triple (3 bandas)'},
           {'evento': 'DOS GEN', 'servidor': 'FFA', 'fecha': '01/10', 'ronda': 'cuartos', 'ladoA': 'Zignos',
            'ladoB': 'Snow', 'ganador': 'Snow', 'notas': ''}]
    _fc_si = marcar_cobra([dict(f) for f in _fc], decidir=lambda *a: {'Geoka': 'octavos'})
    _fc_no = marcar_cobra([dict(f) for f in _fc], decidir=lambda *a: {})
    # la NAVE DE FUNA de Revo (2/5): la fase con ❌, la final de dos sin
    # «CAMPEÓN» y el podio con medallas (Dlx, 29/09/2026)
    _nf = ('nave de funa:\n\n1 - [Black demon] ❌\n2 - [Darkomc] ❌\n3 - [Saiko] ❌\n4 - [Tam]\n'
           '5 - [Diego] ❌\n6 - [multi]\n7 - [Guess]\n8 - [xubaru] ❌\n\nFinal\n\n[Guess] 🆚 [tam]\n\n'
           '🥇 tam\n🥈 guess\n🥉 multi')
    _fnf, _dnf, _ = filas_de({'texto': _nf, 'guild': '1468472442925092958', 'servidor': 'FFA',
                              'fecha': '02/05'}, nombre='NAVE', fecha='02/05')
    _fase = [f for f in _fnf if f['ronda'] == 'fase de eliminación']
    # 🔑 el nombre que en ESE servidor es otra persona (Carlosss y Number VE en DDF, 03/10/2026)
    _fo = [{'ladoA': 'CARLOS🇪🇨', 'ladoB': 'NUMBER🇻🇪, Xplicit', 'ganador': 'CARLOS🇪🇨', 'notas': ''}]
    _mo = {'DDF': {'carlos': 'Carlosss', 'number': 'Number VE'}}
    _fo_ddf = otro_en_servidor([dict(f) for f in _fo], 'DDF', mapa=_mo)
    _fo_ffa = otro_en_servidor([dict(f) for f in _fo], 'FFA', mapa=_mo)
    # 🔗 el equipo escrito con « Y » (la #602 de DDS, 12/11/2026): «KUN Y CARLOS» → «KUN Y Carlosss»
    _fo_y = otro_en_servidor([{'ladoA': 'KUN Y CARLOS', 'ladoB': 'Fernando y Lucas', 'ganador': 'KUN Y CARLOS',
                               'notas': ''}], 'DDS', mapa={'DDS': {'carlos': 'Carlosss'}})
    _fo_cob = otro_en_servidor([{'ladoA': 'Sin límites 🇵🇪', 'ladoB': 'Yo mc 🇨🇱', 'ganador': '',
                                 'notas': 'cobra: Sin límites 🇵🇪; cobra: Yo mc 🇨🇱; nadie siguió: ✅ Decidir'}],
                               'FFA', mapa={'FFA': {'yomc': 'Cronox'}})
    # 🔴 las notas que nombran a una persona siguen al lado (auditoría del 19/11/2026), con los casos reales: ver
    # `NOTA_CON_NOMBRE`. #629 (ACAD, 13/11) «Revivido: Damián 🇵🇪» es Dominick, #486 (DDF, 18/10) «Drafteado: CARLOS🇪🇨»
    # es Carlosss, #529 (FDS, 26/10) «Walk-in 1: Sosa» y «Luck» son .SosaATR y Lucky, y «Sin integrantes:» queda igual
    _nn_acad = otro_en_servidor([{'ladoA': 'Monet, Leyenda', 'ladoB': 'Damián 🇵🇪', 'ganador': 'Monet, Leyenda',
                                  'notas': 'triple (4 bandas, pasan 2); también pasa: Leyenda.X5 🇦🇷; Revivido: Damián 🇵🇪'}],
                                'ACAD', mapa={'ACAD': {'damian': 'Dominick'}})
    _nn_ddf = otro_en_servidor([{'ladoA': 'Mosquitrap 🦟, Adriagner', 'ladoB': 'CARLOS🇪🇨, Keider',
                                 'ganador': 'Mosquitrap 🦟, Adriagner', 'notas': 'Drafteado: CARLOS🇪🇨'}],
                               'DDF', mapa={'DDF': {'carlos': 'Carlosss'}})
    _nn_fds = otro_en_servidor([{'ladoA': 'sosa🇺🇾', 'ladoB': 'Vilca 🇵🇪', 'ganador': 'sosa🇺🇾',
                                 'notas': 'Walk-in 1: Sosa; Walk-in 1: Vilca🇵🇪'},
                                {'ladoA': 'okam🇨🇷', 'ladoB': 'Luck 🇵🇾', 'ganador': 'okam🇨🇷',
                                 'notas': 'triple (3 bandas); Walk-in 1: OKAM🇨🇷; Walk-in 1: Luck 🇵🇾; Pokemon: luck'},
                                {'ladoA': 'okam🇨🇷 -sosa🇺🇾', 'ladoB': 'Scot', 'ganador': 'okam🇨🇷 -sosa🇺🇾',
                                 'notas': 'Sin integrantes: okam🇨🇷 -sosa🇺🇾'}],
                               'FDS', mapa={'FDS': {'sosa': '.SosaATR', 'luck': 'Lucky'}})
    # … y lo de un evento (#493, FFA, 20/10: «Drafteado: asura 🇯🇵» es AKARK, lo decidió el ciclo con la R21) y la bandera
    _nn_ev = otro_en_evento([{'evento': 'PANDILLAS', 'servidor': 'FFA', 'fecha': '20/10', 'ronda': 'octavos',
                              'ladoA': 'AKARK, Desu', 'ladoB': 'asura 🇯🇵', 'ganador': 'AKARK, Desu',
                              'notas': 'triple (3 bandas, pasan 2); también pasa: DESUU 🇨🇱; Drafteado: asura 🇯🇵'}],
                            decidir=lambda ev, sv, fe: {'asura': 'AKARK'} if ev == 'PANDILLAS' else {})
    _nn_pb = por_bandera([{'ladoA': 'CARLOS🇪🇨', 'ladoB': 'X', 'ganador': 'CARLOS🇪🇨', 'notas': 'Revivido: CARLOS🇪🇨'}],
                         padron={'carlos': ('Carlos', 'mx', '1'), 'carlosss': ('Carlosss', 'ec', '2')},
                         firmas={('carlos', 'ec'): {'2'}, ('carlos', 'mx'): {'1'}})
    # 📣 lo corregido desde un reporte (13/10/2026): el nombre, sólo en ESE evento; el ganador, aunque la llave diga otro
    _ev464 = [{'evento': 'IDS V.2', 'servidor': 'URBF', 'fecha': '12/10', 'ronda': 'cuartos', 'ladoA': 'Agus 🇦🇷',
               'ladoB': 'Korey', 'ganador': 'Agus 🇦🇷', 'notas': ''},
              {'evento': 'IDS V.2', 'servidor': 'URBF', 'fecha': '12/10', 'ronda': 'final',
               'ladoA': 'Presagio, NC, Agus', 'ladoB': 'Guess, Nemi', 'ganador': 'Presagio, NC, Agus', 'notas': ''}]
    _qe = lambda ev, sv, fe: {'agus': 'AGUSTÍN51K'} if (ev, sv, fe) == ('IDS V.2', 'URBF', '12/10') else {}  # noqa: E731
    _oe = otro_en_evento([dict(f) for f in _ev464], decidir=_qe)
    _oe_otro = otro_en_evento([dict(f, fecha='13/10') for f in _ev464], decidir=_qe)
    # 🚩 dos Funk de dos países en el mismo equipo (qcyo rapeen 17, #681, 01/12/2026): la decisión lleva la bandera
    _ev681 = [{'evento': 'qcyo rapeen 17', 'servidor': 'FFA', 'fecha': '23/11', 'ronda': 'final',
               'ladoA': 'Oasis🇨🇱+Over🇦🇷', 'ladoB': 'Funk🇦🇷+Funk🇻🇪+blitz🇦🇷', 'ganador': 'Oasis🇨🇱+Over🇦🇷', 'notas': ''}]
    _oe_b = otro_en_evento([dict(f) for f in _ev681],
                           decidir=lambda *a: {'funk|🇦🇷': 'Provenza', 'funk|🇻🇪': 'Tenor'})
    _oe_b1 = otro_en_evento([dict(f) for f in _ev681], decidir=lambda *a: {'funk': 'Provenza'})
    # 🎮 los refuerzos de una final, por decisión (KISS OF SHINIGAMI, #633, 01/12/2026)
    _pk = [{'evento': 'KISS OF SHINIGAMI', 'servidor': 'FFA', 'fecha': '13/11', 'ronda': 'semifinales',
            'ladoA': 'Oasis', 'ladoB': 'Zignos', 'ganador': 'Oasis', 'notas': ''},
           {'evento': 'KISS OF SHINIGAMI', 'servidor': 'FFA', 'fecha': '13/11', 'ronda': 'final',
            'ladoA': 'Oasis', 'ladoB': 'Snow', 'ganador': 'Oasis', 'notas': ''}]
    _pk_si = pokemon_decidido([dict(f) for f in _pk], decidir=lambda *a: {'final': ['Nacho', '7']})
    _pk_no = pokemon_decidido([dict(f) for f in _pk], decidir=lambda *a: {})
    _gf_t = [{'ronda': 'octavos', 'ladoA': 'MATICERNA', 'ladoB': 'Agus', 'ganador': 'MATICERNA', 'notas': 'triple (3 bandas)'},
             {'ronda': 'octavos', 'ladoA': 'MATICERNA', 'ladoB': 'Henry', 'ganador': 'MATICERNA', 'notas': 'triple (3 bandas)'},
             {'ronda': 'final', 'ladoA': 'PRAISERIZA', 'ladoB': 'Liberia', 'ganador': 'PRAISERIZA', 'notas': ''}]
    _gf = ganador_forzado([dict(f, evento='X', servidor='FFA', fecha='07/10') for f in _gf_t], decidir=lambda *a: [
        {'ronda': 'octavos', 'lados': ['MATICERNA', 'Agus', 'Henry'], 'ganador': 'Henry'},
        {'ronda': 'final', 'lados': ['PRAISERIZA', 'Liberia'], 'ganador': 'PRAISERIZA'}])
    # 🇪🇨 la bandera entre un nombre y el que empieza igual (12/11/2026): Carlos 🇲🇽 / Carlosss 🇪🇨 / Carlosmo 🇪🇸, con las
    # cuentas inventadas y cómo se anota cada una
    _pb_pad = {'carlos': ('Carlos', 'mx', '1'), 'carlosss': ('Carlosss', 'ec', '2'), 'carlosmo': ('Carlosmo', 'es', '3'),
               'number': ('Number', 'uy', '4'), 'numberve': ('Number VE', 've', '5'), 'sol': ('SOL', 'pe', '6'),
               'solar': ('Solar', 'cl', '7')}
    _pb_fir = {('carlos', 'ec'): {'2'}, ('carlos', 'mx'): {'1'}, ('number', 've'): {'5'}, ('number', 'uy'): {'4'},
               ('sol', 'cl'): {'7'}, ('carlos', 'es'): {'1'}}
    _pb = por_bandera([{'ladoA': 'INN🇦🇷&CARLOS🇪🇨', 'ladoB': 'NUMBER🇻🇪', 'ganador': 'INN🇦🇷&CARLOS🇪🇨', 'notas': ''},
                       {'ladoA': 'CARLOS', 'ladoB': 'Y', 'ganador': 'CARLOS', 'notas': 'cobra: CARLOS 🇪🇨'}],
                      padron=_pb_pad, firmas=_pb_fir)
    # 🚩 «dante» es de dos: la bandera lo dice; sin ella, la cuenta que se anotó ese día (Dlx, 19/12/2026)
    _dd_m, _dd_p = {'dante': {'ar': 'Delux', 'mx': 'Dantemx'}}, {'delux': ('Delux', 'ar', '1'), 'dantemx': ('Dantemx', 'mx', '2')}
    _dd = lambda a, quienes=(): de_dos_personas([{'ronda': 'octavos', 'ladoA': a, 'ladoB': 'X', 'ganador': a, 'notas': ''}],  # noqa: E731
                                               _dd_m, _dd_p, set(quienes))[0]['ladoA']
    _nx = lambda a, quienes=(): de_dos_personas([{'ronda': 'octavos', 'ladoA': a, 'ladoB': 'X', 'ganador': a, 'notas': ''}],  # noqa: E731
                                               {'nexus': {'co': 'SONIC_DORADITO', 'pe': 'NXUZ', '': 'NXUZ'}},
                                               {'sonicdoradito': ('SONIC_DORADITO', 'co', '1'), 'nxuz': ('NXUZ', 'pe', '2')}, set(quienes))[0]['ladoA']
    _dd_616 = de_dos_personas([
        {'ronda': 'semifinales', 'ladoA': 'nc', 'ladoB': 'crizj', 'ganador': 'nc', 'notas': ''},
        {'ronda': 'semifinales', 'ladoA': 'delux', 'ladoB': 'BASTY', 'ganador': 'BASTY', 'notas': ''},
        {'ronda': 'semifinales', 'ladoA': 'dante', 'ladoB': 'criz', 'ganador': '', 'notas': ''}], _dd_m, _dd_p, {'1'})
    _pb_guion = por_bandera([{'ladoA': 'okam🇨🇷 -sosa🇺🇾', 'ladoB': 'Scot 🇵🇪 - Sosa 🇺🇾', 'ganador': 'okam🇨🇷 -sosa🇺🇾',
                              'notas': ''}],
                            padron=dict(_pb_pad, sosa=('Sosa', 'ar', '9'), sosaatr=('.SosaATR', 'uy', '10')),
                            firmas={('sosa', 'uy'): {'10'}})
    _q_guion = otro_en_servidor([{'ladoA': 'okam🇨🇷 -sosa🇺🇾', 'ladoB': 'Leonar-T', 'ganador': '', 'notas': ''}], 'FDS',
                                mapa={'FDS': {'sosa': '.SosaATR', 'leonar': 'X'}})
    _pb_dos = por_bandera([{'ladoA': 'CARLOS🇪🇨', 'ladoB': 'CARLOS', 'ganador': 'CARLOS', 'notas': ''},
                           {'ladoA': 'CARLOS🇲🇽', 'ladoB': 'X', 'ganador': 'X', 'notas': ''}], padron=_pb_pad, firmas=_pb_fir)
    _DISFRACES = ['payaso', 'doctor', 'pinata', 'scarface', 'conejita', 'aceite', 'momia', 'vampiro']
    casos = [
        ('la bandera elige entre un nombre y el que empieza igual: «CARLOS🇪🇨» es Carlosss y «NUMBER🇻🇪» Number VE, '
         'también en un equipo y en «cobra:»; «carlos🇲🇽» sigue siendo Carlos (12/11/2026)',
         (_pb[0]['ladoA'], _pb[0]['ladoB'], _pb[0]['ganador']) == ('INN🇦🇷&Carlosss', 'Number VE', 'INN🇦🇷&Carlosss')
         and _pb[1]['notas'] == 'cobra: Carlosss' and quien_por_bandera('carlos🇲🇽', _pb_pad, _pb_fir) is None),
        ('… también en la pareja con guion de la FDS («okam🇨🇷 -sosa🇺🇾»), y «Leonar-T» sigue siendo un nombre',
         (_pb_guion[0]['ladoA'], _pb_guion[0]['ladoB']) == ('okam🇨🇷 -.SosaATR', 'Scot 🇵🇪 - .SosaATR')
         and (_q_guion[0]['ladoA'], _q_guion[0]['ladoB']) == ('okam🇨🇷 -.SosaATR', 'Leonar-T')),
        ('… y el mismo nombre sin bandera lo sigue, salvo que el evento lo escriba también con la del otro',
         _pb[1]['ladoA'] == 'Carlosss' and (_pb_dos[0]['ladoA'], _pb_dos[0]['ladoB'], _pb_dos[1]['ladoA'])
         == ('Carlosss', 'CARLOS', 'CARLOS🇲🇽')),
        ('… y no cambia sin las tres pruebas: tres letras («SOL🇨🇱» no es Solar), la cuenta que nunca se anotó así '
         '(«CARLOS🇪🇸» y Carlosmo), dos candidatos, dos banderas o el nombre que ya es de ese país',
         quien_por_bandera('SOL🇨🇱', _pb_pad, _pb_fir) is None
         and quien_por_bandera('CARLOS🇪🇸', _pb_pad, _pb_fir) is None
         and quien_por_bandera('CARLOS🇪🇨', dict(_pb_pad, carloss=('Carloss', 'ec', '8')), _pb_fir) is None
         and quien_por_bandera('CARLOS🇪🇨🇲🇽', _pb_pad, _pb_fir) is None
         and quien_por_bandera('NUMBER🇺🇾', _pb_pad, _pb_fir) is None
         and quien_por_bandera('CARLOS🇪🇨', _pb_pad, {('carlos', 'ec'): {'2', '1'}}) is None),
        ('un nombre corregido desde un reporte cambia SÓLO en ese evento, también adentro de un equipo, y en otra fecha '
         'no (Agus en la IDS V.2 era AGUSTÍN51K, 13/10/2026)',
         _oe[0]['ladoA'] == 'AGUSTÍN51K' and _oe[0]['ganador'] == 'AGUSTÍN51K' and _oe[0]['ladoB'] == 'Korey'
         and _oe[1]['ladoA'] == 'Presagio, NC, AGUSTÍN51K' and _oe_otro[0]['ladoA'] == 'Agus 🇦🇷'),
        ('con bandera, dos nombres iguales de dos países son dos personas («Funk🇦🇷+Funk🇻🇪» del #681: Provenza y Tenor); '
         'sin bandera, como siempre',
         _oe_b[0]['ladoB'] == 'Provenza+Tenor+blitz🇦🇷' and _oe_b[0]['ladoA'] == 'Oasis🇨🇱+Over🇦🇷'
         and _oe_b1[0]['ladoB'] == 'Provenza+Provenza+blitz🇦🇷'),
        ('«dante🇦🇷» es Delux y «Dante 🇲🇽» es Dantemx; «dante🇨🇱», ninguno; sin bandera, el único que se anotó ese día, y con los dos '
         'anotados o ninguno queda como está',
         [_dd('dante🇦🇷'), _dd('Dante 🇲🇽'), _dd('dante🇨🇱'), _dd('dante', '1'), _dd('dante', '12'), _dd('dante')]
         == ['Delux', 'Dantemx', 'dante🇨🇱', 'Delux', 'dante', 'dante']),
        ('«Nexus🇨🇴» es SONIC_DORADITO; «NEXUS» a secas, el que se anotó esa noche, y sin nadie anotado sigue siendo NXUZ (Dlx, 19/12/2026)',
         [_nx('Nexus🇨🇴'), _nx('NEXUS🇵🇪'), _nx('NEXUS', '1'), _nx('NEXUS', '2'), _nx('NEXUS')]
         == ['SONIC_DORADITO', 'NXUZ', 'SONIC_DORADITO', 'NXUZ', 'NXUZ']),
        ('la batalla por el 3.º «dante vs criz» entre los dos que perdieron las semis (delux y crizj) no es una tercera semi (#616)',
         [f['ladoB'] for f in _dd_616] == ['crizj', 'BASTY']),
        ('los refuerzos que Dlx dijo quedan como pokémon en las filas de ESA ronda y de ninguna otra (#633)',
         _pk_si[1]['notas'] == 'Pokemon: Nacho; Pokemon: 7' and _pk_si[0]['notas'] == ''
         and all(f['notas'] == '' for f in _pk_no)),
        ('el ganador corregido desde un reporte rehace esa batalla en su lugar —una triple, contra cada otro lado— y la '
         'que ya estaba bien no se toca',
         [(f['ladoA'], f['ladoB'], f['ganador']) for f in _gf] == [('Henry', 'MATICERNA', 'Henry'), ('Henry', 'Agus', 'Henry'),
                                                                   ('PRAISERIZA', 'Liberia', 'PRAISERIZA')]
         and _gf[0]['notas'] == 'triple (3 bandas); ganador: corregido por Dlx' and _gf[2]['notas'] == ''),
        ('la mitad de una llave ya cargada, con otro nombre, es la ya cargada (#409 = #366, FFA WORLD CUP); con dos '
         'batallas, otro servidor u otra semana, no',
         ya_cargada('(sin titulo)', 'FFA', '27/09', [{'ladoA': 'FULLY', 'ladoB': 'SOL'}, {'ladoA': 'Snow', 'ladoB': 'DXG'},
                                                     {'ladoA': 'YINN', 'ladoB': 'MOLUSCO'}],
                    [{'n': 366, 'sv': 'FFA', 'fecha': '27/09', 'nombre': 'FFA WORLD CUP',
                      'rondas': [{'r': 'Cuartos', 'b': [[['Fully', 'SOL'], 'Fully', ''], [['Snow', 'dxg'], 'Snow', ''],
                                                         [['Molusco', 'yinn'], 'Molusco', '']]}]}]) == 366
         and ya_cargada('(sin titulo)', 'FFA', '27/09', [{'ladoA': 'Snow', 'ladoB': 'DXG'}, {'ladoA': 'YINN', 'ladoB': 'MOLUSCO'}],
                        [{'n': 366, 'sv': 'FFA', 'fecha': '27/09', 'nombre': 'X',
                          'rondas': [{'r': 'Cuartos', 'b': [[['Snow', 'dxg'], '', ''], [['Molusco', 'yinn'], '', '']]}]}]) is None
         and ya_cargada('(sin titulo)', 'FFA', '05/10', [{'ladoA': 'FULLY', 'ladoB': 'SOL'}, {'ladoA': 'Snow', 'ladoB': 'DXG'},
                                                         {'ladoA': 'YINN', 'ladoB': 'MOLUSCO'}],
                        [{'n': 366, 'sv': 'FFA', 'fecha': '27/09', 'nombre': 'FFA WORLD CUP',
                          'rondas': [{'r': 'Cuartos', 'b': [[['Fully', 'SOL'], '', ''], [['Snow', 'dxg'], '', ''],
                                                             [['Molusco', 'yinn'], '', '']]}]}]) is None),
        ('una llave CANCELADA —la #567 de DDF: el aviso cae entre publicarla y terminarla, y es de su anuncio— se retiene; '
         'la de otro servidor, la de otro anuncio y el aviso de antes o de después, no',
         _prueba_cancelada()),
        ('una llave EN PAUSA —«seguimos mañana», avisado después de publicarla— espera; la de otro servidor o de antes, no',
         pausada({'llaves': [{'cuando': '2026-10-07T20:45:15+00:00', 'editado': '2026-10-07T21:16:34+00:00'}]}, 'SR',
                 [{'sv': 'SR', 'tipo': 'pausado', 'pub': 1791415920000}])
         and not pausada({'llaves': [{'cuando': '2026-10-07T20:45:15+00:00'}]}, 'FFA',
                         [{'sv': 'SR', 'tipo': 'pausado', 'pub': 1791415920000}])
         and not pausada({'llaves': [{'cuando': '2026-10-07T20:45:15+00:00'}]}, 'SR',
                         [{'sv': 'SR', 'tipo': 'pausado', 'pub': 1791300000000}])),
        ('«LLAVES» no es un título, ni la «I» de adorno entre barras ni los guiones: Gallos del Under Amateur I (Snake '
         'Rap, 07/10/2026)',
         titulo('# ▌│█║▌║▌║ 🔑  LLAVES 🔑  ║▌║▌║█│▌\n\n> ]|I{•------» (Gallos del Under Amateur I «------•}I|[ \n\n'
                '## 4️⃣ Cuartos 4️⃣ \n** (< A >) ⚔️ (< B >)**') == 'Gallos del Under Amateur I'
         and titulo('# LLAVES\n## CUARTOS\n[A] 🆚 [B]') is None),
        ('en DDF, CARLOS es Carlosss y NUMBER es Number VE (también dentro de un equipo); en FFA, nadie cambia',
         (_fo_ddf[0]['ladoA'], _fo_ddf[0]['ladoB'], _fo_ddf[0]['ganador']) == ('Carlosss', 'Number VE, Xplicit', 'Carlosss')
         and _fo_ffa[0]['ladoA'] == 'CARLOS🇪🇨'),
        ('y en un equipo escrito con « Y » (DDS, #602): «KUN Y CARLOS» es KUN y Carlosss; lo que no está en la lista, igual',
         (_fo_y[0]['ladoA'], _fo_y[0]['ganador'], _fo_y[0]['ladoB']) == ('KUN Y Carlosss', 'KUN Y Carlosss', 'Fernando y Lucas')),
        ('y el «cobra: X» de la nota también: en FFA «Yo mc» es Cronox, y quien no cambia queda igual',
         _fo_cob[0]['ladoB'] == 'Cronox'
         and _fo_cob[0]['notas'] == 'cobra: Sin límites 🇵🇪; cobra: Cronox; nadie siguió: ✅ Decidir'),
        ('y las notas que nombran a una persona siguen al lado: «Revivido: Damián» es Dominick en ACAD (#629), '
         '«Drafteado: CARLOS🇪🇨» Carlosss en DDF (#486), «Walk-in 1: Sosa / Luck» .SosaATR y Lucky en FDS (#529), '
         'y «Pokemon:» también; «Sin integrantes:» no, y lo que no está en la regla queda igual',
         _nn_acad[0]['notas'] == 'triple (4 bandas, pasan 2); también pasa: Leyenda.X5 🇦🇷; Revivido: Dominick'
         and _nn_ddf[0]['notas'] == 'Drafteado: Carlosss' and _nn_ddf[0]['ladoB'] == 'Carlosss, Keider'
         and _nn_fds[0]['notas'] == 'Walk-in 1: .SosaATR; Walk-in 1: Vilca🇵🇪'
         and _nn_fds[1]['notas'] == 'triple (3 bandas); Walk-in 1: OKAM🇨🇷; Walk-in 1: Lucky; Pokemon: Lucky'
         and _nn_fds[2]['ladoA'] == 'okam🇨🇷 -.SosaATR' and _nn_fds[2]['notas'] == 'Sin integrantes: okam🇨🇷 -sosa🇺🇾'),
        ('… también lo que se decidió para UN evento («Drafteado: asura 🇯🇵» es AKARK en #493) y lo que dice la bandera',
         _nn_ev[0]['ladoB'] == 'AKARK'
         and _nn_ev[0]['notas'] == 'triple (3 bandas, pasan 2); también pasa: DESUU 🇨🇱; Drafteado: AKARK'
         and _nn_pb[0]['notas'] == 'Revivido: Carlosss'),
        # ⚠️ «también pasa:» con la ruta del evento al final (« · cuenta nueva, con su anuncio», 20/11/2026, el corte del
        #    motor en #593): el último que pasa cambia, y la ruta queda como estaba, con su espacio
        ('y «también pasa:» con « · cuenta nueva, con su anuncio» al final: el último cambia y la ruta queda intacta',
         otro_en_servidor([{'ladoA': 'A', 'ladoB': 'B', 'ganador': 'A',
                            'notas': 'triple (4 bandas, pasan 2); también pasa: Yo mc 🇨🇱 · ' + RUTA_CUENTA_NUEVA}],
                          'FFA', mapa={'FFA': {'yomc': 'Cronox'}})[0]['notas']
         == 'triple (4 bandas, pasan 2); también pasa: Cronox · ' + RUTA_CUENTA_NUEVA
         and _nombres_de_fila({'notas': 'también pasa: Okam + GHV / Solo · ' + RUTA_CUENTA_NUEVA})[-1] == 'Solo'),
        ('ganó su octavo y no siguió: con la decisión de Dlx, su batalla dice «cobra: Geoka» y nada más cambia',
         _fc_si[0]['notas'] == 'triple (3 bandas); cobra: Geoka 🇦🇷' and _fc_si[1]['notas'] == ''
         and not any('cobra' in f['notas'] for f in _fc_no)),
        ('nave de funa: la final sale del podio (🥇 tam), el 🥉 es tercero y los 5 ❌ caen en la fase',
         [(f['ladoA'], f['ganador']) for f in _fnf if f['ronda'] == 'final'] == [('tam', 'tam')]
         and [f['ladoA'] for f in _fnf if f['ronda'] == 'tercer lugar'] == ['multi']
         and sorted(f['ladoB'] for f in _fase) == ['Black demon', 'Darkomc', 'Diego', 'Saiko', 'xubaru']
         and not _dnf and all(f['participantes'] == 8 for f in _fnf)),
        ('una fase de NAVE DE FUNA no descarta el evento (la lista dice quién cayó)',
         fase_sin_batallas(_nf) is None),
        ('LA SUPERVIVENCIA (05/11/2026): sin batallas, el podio arma la final y el tercer puesto, el 🏅 es el cuarto, nada es '
         'duelo y los 💀 caen en la fase',
         _sup(True)),
        ('y un cypher sin 💀, sin final ni podio paga sólo participación (Dlx, 09/11: «si es sólo CYPHER que sea sólo '
         'participación»)',
         _sup(False)),
        ('quien juega solo en un 2VS2 (alguien del padrón) no es un equipo: cobra como siempre',
         'Sin integrantes' not in _eq_per[0]['notas'] and not _eq_per_i),
        ('TEAM VENECIA sin inscripción: la fila queda, con «Sin integrantes», y no cobra nadie',
         _eq_sin[0]['ladoB'] == 'TEAM VENECIA' and 'Sin integrantes: TEAM VENECIA' in _eq_sin[0]['notas']
         and _eq_sin_i[0][4] == [] and equipos_con_nombre(_teq) == (['TEAM VENECIA'], 2)),
        ('con su inscripción «NOMBRE (A+B)», el lado pasa a ser A + B, también de ganador',
         _eq_con[0]['ladoB'] == 'RUDO + TITO' and _eq_con[0]['ganador'] == 'RUDO + TITO'
         and 'Equipo: TEAM VENECIA' in _eq_con[0]['notas']),
        ('la inscripción de otra noche no dice quiénes son hoy',
         _eq_vieja[0]['ladoB'] == 'TEAM VENECIA' and 'Sin integrantes' in _eq_vieja[0]['notas']),
        ('si la inscripción nombra a quien juega en otro lado de la llave, no se adivina (VOL.13)',
         _eq_choca[0]['ladoB'] == 'TEAM VENECIA' and 'otro lado' in _eq_choca_i[0][5]),
        ('lo que decidió Dlx manda', _eq_dec[0]['ladoB'] == 'Uno + Dos'),
        ('… también en un MULTIVERSE, donde el formato no dice nada, y sin tocar al otro lado (qcyo rapeen 2, #497)',
         _eq_mix[0]['ladoA'] == 'Provenza + Tam + Tenor' and _eq_mix[0]['ganador'] == 'Provenza + Tam + Tenor'
         and _eq_mix[0]['ladoB'] == 'Six' and 'Equipo: Ed, Edd y Eddy' in _eq_mix[0]['notas'] and len(_eq_mix_i) == 1),
        ('#512 (FFA, 24/10): «(El terror de tu waa) bna🇦🇫 + neo🇦🇫» es la inscripción de «EL TERROR DE TU WA 🇦🇷» —el '
         'nombre adelante y con un typo—, con los integrantes como los escribieron',
         integrantes_inscritos('EL TERROR DE TU WA 🇦🇷', 'FFA', _cu512, _i512) == ['bna🇦🇫', 'neo🇦🇫']),
        ('… y el campeón cobra: la final pasa a bna + neo, también de ganador, y el motor se los paga a BNA y a Neo',
         [E.norm(x) for x in _e512[1]['ladoA'].split(' + ')] == ['bna', 'neo'] and _e512[1]['ganador'] == _e512[1]['ladoA']
         and 'Equipo: EL TERROR DE TU WA' in _e512[1]['notas'] and 'Sin integrantes' not in _e512[1]['notas']
         and [__import__('motor')._resolvedor()[0](x) for x in _e512[1]['ganador'].split(' + ')] == ['BNA', 'Neo']),
        ('🛡️ guardia: los integrantes de la inscripción llegan a las reglas de Dlx como los escribieron: en FFA '
         '«CARLOS🇪🇨» es Carlosss (por_bandera) y en DDF «AGUSTIN» es EIDP (por_servidor)',
         _g_ffa.split(' + ')[0] == 'Carlosss' and _g_ddf.split(' + ')[0] == 'EIDP'),
        ('el parecido no le da a «LAS INVENCIBLES» la inscripción de «LOS INVENCIBLES», otro equipo de la llave: Juan y '
         'Pedro cobran una vez',
         _e_inv[0]['ladoA'] == 'Juan + Pedro' and _e_inv[0]['ladoB'] == 'LAS INVENCIBLES'
         and 'Sin integrantes: LAS INVENCIBLES' in _e_inv[0]['notas']),
        ('y un nombre de menos de 6 letras sólo vale igual: «DUO (Ana+Beto)» no es «DUOS»', _i_duo == []),
        ('… y LOS LAPICES DEL EXAMEN CHUNIN sigue sin integrantes: NC juega además con Lukas',
         _e512[0]['ladoB'] == 'LOS LAPICES DEL EXAMEN CHUNIN 🇦🇷'
         and 'Sin integrantes: LOS LAPICES DEL EXAMEN CHUNIN' in _e512[0]['notas']
         and any('otro lado' in x[5] for x in _e512_i if 'LAPICES' in x[3])),
        ('el parecido no junta «LOS PIBES 1» con «LOS PIBES 2», ni elige entre dos parecidos con gente distinta, y '
         '«(Nxuz + tayo)🇵🇪» no es un equipo con nombre',
         _i_num == [] and _i_dos == [] and _i_nx == []),
        ('la inscripción dice BNA y la llave pone en otro lado a HINJKYBESUK, su AKA: se sigue viendo, por persona',
         _e_aka[0]['ladoB'] == 'TEAM VENECIA' and 'otro lado' in _e_aka_i[0][5]),
        # ➖ la pareja con guion (19/11/2026)
        ('#492 (FFA, 19/10): la lectura parte «223🇦🇹-LIBERIA🇦🇪» en «223🇦🇹 + LIBERIA🇦🇪» (la regla de main) y «223» es '
         'Six en FFA: cobran Six y Liberia; `integrantes_por_guion()` la sigue reconociendo, de respaldo',
         _semi492(_t492) == '223🇦🇹 + LIBERIA🇦🇪' and _e492[0]['ladoB'] == 'Six + LIBERIA🇦🇪'
         and 'Sin integrantes' not in _e492[0]['notas'] and _e492_i == []
         and integrantes_por_guion('223🇦🇹-LIBERIA🇦🇪', 'FFA') == ['223🇦🇹', 'LIBERIA🇦🇪']),
        ('… sólo si TODAS las piezas son alguien: «223» fuera de FFA no es nadie, «YIN - SON 🇺🇸» (#491, ACAD) es una '
         'persona que dio de alta Dlx, y «Leonar-T» y «VALLES-T» son nombres',
         integrantes_por_guion('223🇦🇹-LIBERIA🇦🇪', 'ACAD') == [] and integrantes_por_guion('YIN - SON 🇺🇸', 'ACAD') == []
         and integrantes_por_guion('Leonar-T 🇲🇽') == [] and integrantes_por_guion('VALLES-T') == []
         and integrantes_por_guion('Liberia - Liberia') == [] and integrantes_por_guion('Liberia -') == []),
        ('… y la lectura la parte igual si una pieza juega además en otro lado, o si son tres en un 2v2: manda la regla '
         'de main, que la ronda sea de equipos',
         _semi492(_t492o) == '223🇦🇹 + LIBERIA🇦🇪' and _semi492(_t492t) == 'Liberia + Konan + Axinu'
         and integrantes_por_guion('Liberia-Konan-Axinu', 'FFA') == ['Liberia', 'Konan', 'Axinu']),
        ('🔀 la final y el «nadie siguió» que entran después del último otro_en_servidor: con su equipo y con «223» ya '
         'Six (FFA), también en el «cobra:»; lo leído no cambia, y sin filas nuevas no se toca nada',
         'Six' in _s_g[1]['ladoA'].split(' + ') and _s_g[1]['ganador'] == _s_g[1]['ladoA']
         and '223' not in _s_g[1]['ladoA']
         and 'Six' in _s_g[2]['ladoA'].split(' + ') and re.search(r'cobra: Six \+ ', _s_g[2]['notas'])
         and '223' not in _s_g[2]['notas']
         and _s_g[0] == dict(_lei_g[0]) and _s_g0 == _lei_g),
        ('#621 (FDS, 25/09): la semi sin final (R26) de «last 🏳️‍⚧️ - Leyenda x5 🇦🇷:» ya no cobra como UNA persona: '
         'LAST + Leyenda, también en el «cobra:»',
         ' + ' in _l621m and [f['ladoB'] for f in _e621 if 'Vilca' in f['ladoA']] == [_l621m]
         and any('cobra: %s;' % _l621m in f['notas'] for f in _e621)
         and not any('cobra: ' + _l621 in f['notas'] for f in _e621) and _e621_igual),
        ('… y el equipo que no se sabe quiénes son, «Sin integrantes» también ahí (el motor no le paga), sin anotarlo '
         'dos veces',
         any('Sin integrantes: TEAM VENECIA' in f['notas'] and 'cobra: TEAM VENECIA' in f['notas'] for f in _e621s)
         and [x[4] for x in _e621s_i] == [[]] and _e621s_igual),
        ('el pokemon de la final queda anotado en esa fila',
         len(fin) == 1 and 'Pokemon: Beto' in fin[0]['notas']),
        ('y no se lo cuenta como revivido (§10.3)', 'Revivido' not in notas),
        ('el pokemon no suma al plantel',
         plantel(hp['texto']) == {'ana', 'beto', 'caro', 'dani', 'eze'}
         and plantel('`[ CUARTOS ]`\n⌞Ana⌝ 🆚 ⌞Beto⌝\n`[ FINAL ]`\n⌞Ana⌝ 🆚 '
                     '⌞Zzz (P)⌝') == {'ana', 'beto'}),
        ('el paréntesis no inventa gente: `gekto(chianluka+makma)`',
         plantel('`[ CUARTOS ]`\n⌞gekto(chianluka)⌝ 🆚 ⌞Makma⌝\n`[ FINAL ]`\n'
                 '⌞gekto(chianluka+makma)⌝ 🆚 ⌞nhp⌝')
         == {'gekto', 'makma', 'nhp', 'chianluka'}),
        ('y el que está adentro escrito distinto no se cuenta dos veces',
         plantel('`[ CUARTOS ]`\n⌞SAITO(blody)⌝ 🆚 ⌞Bloody⌝\n`[ FINAL ]`\n'
                 '⌞SAITO⌝ 🆚 ⌞Ana⌝') == {'saito', 'bloody', 'ana'}),
        ('el ganador guardado con un adorno sigue siendo ese lado: no hay un Carlosmo contra Carlosmo',
         _lado_decidido('💀 Carlosmo (Payaso de it) 🇵🇪', ['Carlosmo (Payaso de it) 🇵🇪', 'Miniboy 🇨🇱 LEVI'])
         == 'Carlosmo (Payaso de it) 🇵🇪' and _lado_decidido('', ['A', 'B']) == ''
         and _lado_decidido('Otro', ['A', 'B']) == 'Otro'),
        ('con 16 lados, el disfraz entre paréntesis no suma; con menos sí puede ser alguien',
         len(plantel('`[ OCTAVOS ]`\n' + '\n'.join('⌞Uno%s (%s)⌝ 🆚 ⌞Dos%s⌝' % (c, d, c) for c, d in zip('abcdefgh', _DISFRACES)))) == 16
         and len(plantel('`[ CUARTOS ]`\n' + '\n'.join('⌞Uno%s (%s)⌝ 🆚 ⌞Dos%s⌝' % (c, d, c) for c, d in zip('abcd', _DISFRACES)))) == 12),
        ('en un draft, el que vuelve en un equipo es drafteado',
         'Drafteado: Beto' in ' '.join(f['notas'] for f in fd)),
        ('el ABSORBIDO es drafteado aunque la llave no diga pandillas ni draft (Dlx, 14/10/2026: «Sí, drafteado»)',
         'Drafteado: Beto' in ' '.join(f['notas'] for f in fab) and 'Revivido' not in ' '.join(f['notas'] for f in fab)),
        ('… y quien vuelve con OTRO equipo, no el de quien le ganó, sigue siendo revivido',
         'Revivido: Beto' in ' '.join(f['notas'] for f in fno)),
        ('la marca de revivido sin mayúsculas y con la palabra: «(r)», «[rebibido]» (auditoría del 14/10/2026)',
         [m.group(1).strip() for m in REVIVIDO_MARCA.finditer('⌞onzas.s🇻🇪(r)⌝ 🆚 ⌞X⌝\n⌞Majiztral[rebibido]⌝ 🆚 ⌞Y⌝')]
         == ['onzas.s🇻🇪', 'Majiztral']),
        ('en PANDILLAS también: el que el ganador se lleva es drafteado, no revivido (Dlx, 14/10/2026)',
         'Drafteado: Beto' in ' '.join(f['notas'] for f in fpd)
         and 'Revivido' not in ' '.join(f['notas'] for f in fpd)),
        ('y si «Pandillas» lo dice sólo el anuncio, también (LA REDENCIÓN VOL.4)',
         'Drafteado: Beto' in ' '.join(f['notas'] for f in fpa) and 'Revivido' not in ' '.join(f['notas'] for f in fpa)
         and formato_de({'modalidad': ' Pandillas ', 'nombre': 'X'}) == 'Pandillas · X' and formato_de(None) == ''),
        # 👥 el draft con paréntesis (#735, qcyo rapeen 19, FFA, 29/11/2026): los de adentro son del equipo
        ('👥 en un draft, `snow🇨🇴(gian🇨🇦+pelota🇵🇾)` es un equipo de tres y el podio también (#735); el pokémon de un '
         'equipo, las marcas y el revivido quedan como vinieron',
         parentesis_de_draft('# FINAL\n# [snow🇨🇴(gian🇨🇦+pelota🇵🇾)]  🆚 [Park-Ji Sung🇰🇷(Fokox🇲🇽+familiafortunayexito🇫🇷)]\n'
                             '# 🥇 𝄆 CAMPEÓN: Park-Ji Sung🇰🇷(Fokox🇲🇽+familiafortunayexito🇫🇷)')
         == ('# FINAL\n# [snow🇨🇴 + gian🇨🇦+pelota🇵🇾]  🆚 [Park-Ji Sung🇰🇷 + Fokox🇲🇽+familiafortunayexito🇫🇷]\n'
             '# 🥇 𝄆 CAMPEÓN: Park-Ji Sung🇰🇷 + Fokox🇲🇽+familiafortunayexito🇫🇷')
         and parentesis_de_draft('⌞Zignos 🇩🇴 + Presagio 🇦🇷(SIX)⌝ 🆚 ⌞ANA (R)⌝ 🆚 ⌞Bea(Revivido)⌝ 🆚 ⌞CRIZJ(REMPLAZO)⌝')
         == '⌞Zignos 🇩🇴 + Presagio 🇦🇷(SIX)⌝ 🆚 ⌞ANA (R)⌝ 🆚 ⌞Bea(Revivido)⌝ 🆚 ⌞CRIZJ(REMPLAZO)⌝'),
        ('👥 … y en esa llave, el de la triple que «también pasa» y vuelve en el MISMO equipo cayó: se lo llevaron '
         '(gian, #735); el que pasa a otro lado sí pasó',
         [(f['ladoA'], f['ladoB'], f['ganador'], f['notas']) for f in capitan_de_draft([
             {'ronda': 'cuartos', 'ladoA': 'gian', 'ladoB': 'trelok', 'ganador': 'gian',
              'notas': 'triple (3 bandas, pasan 2); también pasa: snow'},
             {'ronda': 'cuartos', 'ladoA': 'Ana', 'ladoB': 'Cid', 'ganador': 'Ana',
              'notas': 'triple (3 bandas, pasan 2); también pasa: Bea'},
             {'ronda': 'semifinales', 'ladoA': 'snow + gian', 'ladoB': 'Ana', 'ganador': 'snow + gian', 'notas': ''},
             {'ronda': 'semifinales', 'ladoA': 'Bea', 'ladoB': 'Dan', 'ganador': 'Bea', 'notas': ''}])]
         == [('snow', 'trelok', 'snow', 'triple (3 bandas)'), ('snow', 'gian', 'snow', 'triple (3 bandas)'),
             ('Ana', 'Cid', 'Ana', 'triple (3 bandas, pasan 2); también pasa: Bea'),
             ('snow + gian', 'Ana', 'snow + gian', ''), ('Bea', 'Dan', 'Bea', '')]),
        ('la «R» suelta después de la bandera es revivido; sin bandera, no (Dlx: «C»)',
         [m.group(1) for m in REVIVIDO_R.finditer(
             '▪️   [PICHULITA 🇦🇷 + SIX 🇦🇷 R] 🆚 [GOCHO 🇨🇴 R + ANA 🇦🇷]\n⌞RICKY FORT 🇦🇷 R⌝ 🆚 ⌞ROMEO R⌝\n'
             'CAMPEÓN: NADIE 🇦🇷 RODRIGO')] == ['SIX', 'GOCHO', 'RICKY FORT']),
        ('el invitado de honor no es walk-in (§9.2)',
         not any('Walk-in' in f['notas'] for f in fw)),
        ('filtros de 3 por un lugar: los que entran directo a octavos no son '
         'walk-in (FFA WORLD CUP)', not any('Walk-in' in f['notas'] for f in fwc)),
        ('… y MATI en octavos es MATICERNA en cuartos', not any(
            'MATICERNA' in f['notas'] for f in fwc)),
        ('pero el que aparece recién en cuartos sigue siendo walk-in',
         [f['notas'] for f in fwc2 if 'Walk-in' in f['notas']] == ['Walk-in 1: ZETA']),
        ('GG SANGRERAP #6 (FDS, #529): el «PLAY - OFF» es la previa (filtros), así que los seis que entraron directo a '
         'cuartos no son walk-in',
         not any('Walk-in' in f['notas'] for f in fw529)
         and [f['ronda'] for f in fw529][:3] == ['filtros'] * 3
         and sum(1 for f in fw529 if f['ronda'] == 'cuartos') == 6),
        ('DUO STYLE 2 VS 2 EDICION 4 (DDS, #602): «MARK Y TOBALSILLO» en cuartos es el equipo de octavos escrito al '
         'revés, no un walk-in (Mark98 y TOBALSILLO cobran 1.250 y no 625), y ganó su octavo',
         not any('Walk-in' in f['notas'] for f in fw602)
         and any(f['ronda'] == 'octavos' and f['ganador'] == 'TOBALSILLO Y MARK' for f in fw602)),
        ('… también con el nombre ya corregido en las filas («Mark98 Y TOBALSILLO», la segunda pasada de los walk-ins)',
         any(f['ladoB'] == 'Mark98 Y TOBALSILLO' for f in fw602b) and not any('Walk-in' in f['notas'] for f in fw602b)),
        ('… y con otra fila de octavos, de ✅ Decidir, escrita con coma («Dios, ICON»): la « y » la dice el texto',
         any(f['ladoA'] == 'Dios, ICON' for f in fw602c) and not any('Walk-in' in f['notas'] for f in fw602c)),
        ('… pero en una llave de uno contra uno «JUAN Y PEDRO» es un nombre: si aparece recién en cuartos, es walk-in',
         [f['notas'] for f in fwy if 'Walk-in' in f['notas']] == ['Walk-in 1: JUAN Y PEDRO']),
        ('el que revive en la primera ronda ocupa dos lugares: la escala es del formato',
         repetidos_en_la_primera('# OCTAVOS\n⌞MAJI⌝ 🆚 ⌞MOTE⌝\n⌞TG⌝ 🆚 ⌞MAJI⌝\n'
                                 '# CUARTOS\n⌞MOTE⌝ 🆚 ⌞MAJI⌝\n') == 1
         and repetidos_en_la_primera('# CUARTOS\n⌞A⌝ 🆚 ⌞B⌝\n# FINAL\n⌞A⌝ 🆚 ⌞C⌝\n') == 0),
        ('en la doble, la llave de ganadores repite a quien gana y no es un lugar doble (la de 8 contaba 14)',
         repetidos_en_la_primera('**WINNER BRACKET**\nMATCH 1: Pedro vs Luis\nMATCH 2: Ema vs Xavi\n'
                                 'MATCH 3: Pedro vs Ema\n**LOSER BRACKET**\nMATCH 4: Luis vs Xavi\n'
                                 'MATCH 5: Ema vs Xavi\n**GRAN FINAL**\nMATCH 6: Pedro vs Ema\n') == 0),
        ('el equipo con nombre de un 2VS2 son dos (TEAM VENECIA); en un MULTIVERSE o un 1vs1, nada',
         faltan_en_equipos('# CUARTOS\n[JOTA P + IGUANA] VS [TEAM VENECIA]\n[DOS + PIYI] VS [SOUL B + CHAR]\n'
                           '[PARIA + PRRR] VS [VANDU + MAKMA]\n[ELSOLAR + METO] VS [SNOW + NC]\n') == 1
         and faltan_en_equipos('# CUARTOS\n[ANA + BEA] VS [CID]\n[DAN + EVA + FEDE] VS [GUS]\n') == 0
         and faltan_en_equipos('# CUARTOS\n⌞A⌝ 🆚 ⌞B⌝\n⌞C⌝ 🆚 ⌞D⌝\n') == 0),
        # 🔑 las llaves de broma (Dlx, 28/09/2026: «A · sí»)
        ('quien ya publicó una llave que se cargó, o en la pre-temporada, es conocido; '
         'quien sólo publicó una que nunca se cargó (DENME MODERADOR LPM), no',
         autores_conocidos(_hb, links={'X|FFA|24/09': ['https://discord.com/channels/1/2/22']},
                           guardadas=[]) == {huella_autor(_hb[0]), huella_autor(_hb[1])}),
        ('una llave nueva de alguien nuevo y sin anuncio se retiene, y dice quién la publicó',
         'troll' in (llave_de_broma({'llaves': [_hb[2]]}, _con, [], 'DENME MODERADOR LPM',
                                    'URBF', '29/09') or '')),
        ('con un anuncio de su servidor que la respalda, no',
         llave_de_broma({'llaves': [_hb[2]]}, _con,
                        [{'nombre': 'DENME MODERADOR LPM', 'servidor': 'URBF',
                          'cuando': '2026-09-29T20:00:00'}], 'DENME MODERADOR LPM', 'URBF',
                        '29/09') is None),
        # ⏸️ lo que espera a Dlx (01/12/2026): frena el evento ya cargado, lo suelta «Sí cuenta», y lo nuevo no se frena
        ('⏸️ #597, #372, #630 y #580 esperan a Dlx: cargados, quedan como están; con «Sí cuenta», o sin cargar, siguen; y '
         'ninguna pregunta dice «llaves» en el origen (sería una llave retenida)',
         bool(espera_a_dlx('RED BULL COLOMBIA', 'LKR', '09/11', {'n': 597}, None))
         and bool(espera_a_dlx('__ RAP EXHIBITION 2 8 __', 'SR', '29/09', {'n': 372}, None))
         and bool(espera_a_dlx('ELITE FESTIVAL VOL. 1', 'ACAD', '13/11', {'n': 630}, None))
         and bool(espera_a_dlx('LLAVES PARA LA DISCORD STYLE 17', 'DDS', '23/10', {'n': 580}, None))
         and espera_a_dlx('RED BULL COLOMBIA', 'LKR', '09/11', {'n': 597}, 'cuenta') is None
         and espera_a_dlx('RED BULL COLOMBIA', 'LKR', '09/11', None, None) is None
         and espera_a_dlx('RED BULL COLOMBIA', 'LKR', '10/11', {'n': 1}, None) is None
         # 🥊 y los del 22/12: los mismos que cambian de puntos con las reglas nuevas
         and all(espera_a_dlx(n, s, f, {'n': 1}, None) for n, s, f in (
             ('Opening Especial Pashion 3', 'ACAD', '16/12'), ('BATALLA 1', 'WOF', '11/12'), ('Crisz vsMi lidel', 'WOF', '01/12'),
             ('Darnbless vVSEfimero', 'WOF', '16/12'), ('LIGA FENIX', 'UFLUC', '17/12'), ('(sin titulo)', 'SGR', '08/12'),
             ('SNAKE NAVIRAP', 'SR', '21/12')))
         and espera_a_dlx('BATALLA 1', 'WOF', '09/12', {'n': 820}, None) is None
         # ⚠️ el Dashboard corta la pregunta a los 400 (`decidir.para_web()`): las del 22/12 entran con el final incluido
         and all(len(q) <= 350 for k, q in ESPERAN_A_DLX.items() if k[2].endswith('/12'))
         and 'llaves' not in ORIGEN_ESPERA.lower()),
        # 🏆 #617 (ACAD, 31/10): Dlx contestó «sin campeón» y después la llave se lee con la corona al pie: manda lo
        # contestado, la final queda sin ganador con la nota de R24, y se dice quién dice la llave
        ('#617: el «sin campeón» de Dlx manda sobre la corona que la llave trae después; con otra final, o con «Ganó X», '
         'no se toca',
         (lambda cd617, f617: sin_campeon_contestado(f617, cd617)[1] == 'MILO 🇲🇽'
          and sin_campeon_contestado(f617, cd617)[0][1]['ganador'] == ''
          and SIN_CAMPEON_NOTA in sin_campeon_contestado(f617, cd617)[0][1]['notas']
          and sin_campeon_contestado(f617, cd617)[0][0] == f617[0]
          and tiene_campeon(sin_campeon_contestado(f617, cd617)[0])
          and sin_campeon_contestado([f617[0], dict(f617[1], ladoB='MCO 🇦🇷')], cd617) == (
              [f617[0], dict(f617[1], ladoB='MCO 🇦🇷')], None)
          and sin_campeon_contestado(f617, dict(cd617, ganador='MILO 🇲🇽', promedio=False)) == (f617, None)
          and sin_campeon_contestado(f617, dict(cd617, solo=True)) == (f617, None)
          and sin_campeon_contestado(f617, None) == (f617, None))(
             {'ganador': '(sin campeón)', 'promedio': True, 'ronda': 'final', 'batallas': [['Panchok 🇨🇱', 'MILO 🇲🇽']],
              'pasaron': []},
             [{'ronda': 'semifinales', 'ladoA': 'MILO 🇲🇽', 'ladoB': 'Tokio🇦🇷', 'ganador': 'MILO 🇲🇽', 'notas': ''},
              {'ronda': 'final', 'ladoA': 'MILO 🇲🇽', 'ladoB': 'Panchok 🇨🇱', 'ganador': 'MILO 🇲🇽', 'notas': ''}])),
        # 🏆 el campeón que Dlx eligió en un «Bracket incompleto» (13/10/2026): `con_campeon()` y `ultima_ronda_de()`
        ('Bracket incompleto, «Ganó nacho» en una semifinal de tres sin final: nacho le gana a los otros dos (cobran '
         'semifinal) y es campeón contra «el otro finalista», que no cobra ni es duelo',
         (lambda r: [(f['ronda'], f['ladoA'], f['ladoB'], f['ganador']) for f in r[0]] == [
             ('cuartos', 'cinefilo', 'nc', 'cinefilo'),
             ('semifinal', 'nacho', 'los 3', 'nacho'), ('semifinal', 'nacho', 'baltrip', 'nacho'),
             ('final', 'nacho', OTRO_FINALISTA, 'nacho')]
          and r[1] == [] and 'Sin integrantes: ' + OTRO_FINALISTA in r[0][-1]['notas']
          and 'triple (3 bandas)' in r[0][1]['notas'])(
             con_campeon([{'ronda': 'cuartos', 'ladoA': 'cinefilo', 'ladoB': 'nc', 'ganador': 'cinefilo'}],
                         [('X', 'SEMIFINALES', 'los 3 vs nacho vs baltrip', 'última ronda', ['los 3', 'nacho', 'baltrip'])],
                         {'ganador': 'nacho', 'ronda': 'semifinal', 'batallas': [['los 3', 'nacho', 'baltrip']]}, {}))),
        ('… con dos semis sin final (LA REDENCION VOL.3): la otra queda «nadie siguió» y cobran semifinal los dos',
         (lambda r: [(f['ronda'], f['ladoA'], f['ladoB'], f['ganador']) for f in r[0]] == [
             ('semifinal', 'SNOW', 'tam', 'SNOW'), ('semifinal', 'OASIS, LETRAO', 'Verc', ''),
             ('final', 'SNOW', OTRO_FINALISTA, 'SNOW')]
          and 'nadie siguió' in r[0][1]['notas'] and 'cobra: Verc' in r[0][1]['notas'])(
             con_campeon([], [('X', 'CUARTOS', 'OASIS, LETRAO vs Verc', 'x', ['⚔️ Semifinales: OASIS, LETRAO', 'Verc']),
                              ('X', 'SEMIFINALES', 'SNOW vs tam', 'x', ['⚔️ Semifinales: SNOW', 'tam'])],
                         {'ganador': 'SNOW', 'ronda': 'semifinal',
                          'batallas': [['OASIS, LETRAO', 'Verc'], ['SNOW', 'tam']]}, {}))),
        ('… si la otra semi la llave sí la dice, ése es el otro finalista y cobra subcampeón; en la final, el otro',
         (lambda r1, r2: r1[0][-1]['ladoB'] == 'CID' and 'Sin integrantes' not in r1[0][-1]['notas']
          and [(f['ronda'], f['ladoB']) for f in r2[0]] == [('final', 'NOXVELL')])(
             con_campeon([{'ronda': 'semifinales', 'ladoA': 'CID', 'ladoB': 'DAN', 'ganador': 'CID'}],
                         [('X', 'SEMIFINALES', 'ANA vs BEA', 'x', ['ANA', 'BEA'])],
                         {'ganador': 'ANA', 'ronda': 'semifinal', 'batallas': [['ANA', 'BEA']]}, {}),
             con_campeon([], [('X', 'FINAL', 'WALKER SANITY vs NOXVELL', 'x', ['WALKER SANITY', 'NOXVELL'])],
                         {'ganador': 'WALKER SANITY', 'ronda': 'final', 'batallas': [['WALKER SANITY', 'NOXVELL']]}, {}))),
        # 🏆 R24 (12/11/2026): «sin campeón», la final tal cual, sin ganador y con su nota; y ya no se vuelve a preguntar
        ('R24: «sin campeón» carga la final sin ganador con su nota, y cuenta como resuelta',
         (lambda r: r[2] is True and r[1] == [] and len(r[0]) == 1 and r[0][0]['ganador'] == ''
          and {r[0][0]['ladoA'], r[0][0]['ladoB']} == {'A', 'B'} and SIN_CAMPEON_NOTA in r[0][0]['notas']
          and tiene_campeon(r[0]))(
             con_campeon([], [('X', 'FINAL', 'A vs B', 'x', ['A', 'B'])],
                         {'ganador': '(sin campeón)', 'promedio': True, 'ronda': 'final', 'batallas': [['A', 'B']]},
                         {'evento': 'X', 'servidor': 'LKR', 'fecha': '05/11', 'participantes': 8}))),
        # 🥈 R26 (12/11/2026): «sin final», las semis con `cobra:` y la que tiene ganador también; resuelta
        ('R26: «sin final» paga la semifinal a los de las semis, también al que ganó la suya, y cuenta como resuelta',
         (lambda r: r[2] is True and r[1] == [] and tiene_campeon(r[0])
          and any('cobra: ANA' in f['notas'] for f in r[0]) and any('cobra: CID; cobra: DAN' in f['notas'] for f in r[0]))(
             con_campeon([{'ronda': 'semifinales', 'ladoA': 'ANA', 'ladoB': 'BEA', 'ganador': 'ANA'}],
                         [('X', 'SEMIFINALES', 'CID vs DAN', 'x', ['CID', 'DAN'])],
                         {'ganador': '(sin campeón)', 'sin_final': True, 'ronda': 'semifinal', 'batallas': [['CID', 'DAN']]},
                         {'evento': 'X', 'servidor': 'FDS', 'fecha': '01/10', 'participantes': 8}))),
        ('… y si la decisión ya no calza con la llave, no toca nada y lo dice (la pregunta vuelve)',
         (lambda r: r[1] == [('X', 'FINAL', 'A vs B', 'x', ['A', 'B'])] and r[2] is False)(
             con_campeon([], [('X', 'FINAL', 'A vs B', 'x', ['A', 'B'])],
                         {'ganador': 'Z', 'ronda': 'final', 'batallas': [['A', 'B']]}, {}))),
        # 🔴 la revisión del 14/10/2026
        ('… si la llave CRECIÓ («ganó ANA» en semis y ahora hay «final: ANA vs CID»), tampoco: no se inventa una final',
         (lambda r: r[0] == [] and r[2] is False)(
             con_campeon([], [('X', 'SEMIFINALES', 'ANA vs BEA', 'x', ['ANA', 'BEA']),
                              ('X', 'FINAL', 'ANA vs CID', 'x', ['ANA', 'CID'])],
                         {'ganador': 'ANA', 'ronda': 'semifinal', 'batallas': [['ANA', 'BEA']]}, {}))),
        ('… con la última ronda en cuartos, los que ganaron OTRO cuartos cobran cuartos (`cobra:`), no 0; la final es '
         'contra «el otro finalista»',
         (lambda r: r[2] and 'cobra: CID' in r[0][0]['notas'] and 'cobra: EVA' in r[0][1]['notas']
          and [(f['ronda'], f['ladoA'], f['ladoB'], f['ganador']) for f in r[0][2:]]
          == [('cuartos', 'ANA', 'BEA', 'ANA'), ('final', 'ANA', OTRO_FINALISTA, 'ANA')])(
             con_campeon([{'ronda': 'cuartos', 'ladoA': 'CID', 'ladoB': 'DAN', 'ganador': 'CID'},
                          {'ronda': 'cuartos', 'ladoA': 'EVA', 'ladoB': 'FER', 'ganador': 'EVA'}],
                         [('X', 'CUARTOS', 'ANA vs BEA', 'x', ['ANA', 'BEA'])],
                         {'ganador': 'ANA', 'ronda': 'cuartos', 'batallas': [['ANA', 'BEA']]}, {}))),
        # 🔴 la tercera revisión (14/10/2026): un homónimo SIN bandera
        ('… «Ganó Volk» frente a «volk 🇨🇴»: Volk es el que no tiene bandera, y le gana a uno solo',
         [(f['ladoA'], f['ladoB'], f['ganador']) for f in con_campeon(
             [], [('X', 'FINAL', 'Volk vs volk 🇨🇴', 'x', ['Volk', 'volk 🇨🇴'])],
             {'ganador': 'Volk', 'ronda': 'final', 'batallas': [['Volk', 'volk 🇨🇴']]}, {})[0]]
         == [('Volk', 'volk 🇨🇴', 'Volk')]),
        ('… y si sin bandera calza con dos («Volk» frente a «Volk 🇲🇽» y «volk 🇨🇴»), no se adivina: la pregunta vuelve',
         con_campeon([], [('X', 'FINAL', 'Volk 🇲🇽 vs volk 🇨🇴', 'x', ['Volk 🇲🇽', 'volk 🇨🇴'])],
                     {'ganador': 'Volk', 'ronda': 'final', 'batallas': [['Volk 🇲🇽', 'volk 🇨🇴']]}, {})[2] is False),
        ('… y con bandera: «Ganó volk 🇨🇴» le gana a «Volk 🇲🇽», no al revés',
         [(f['ladoA'], f['ladoB'], f['ganador']) for f in con_campeon(
             [], [('X', 'FINAL', 'Volk 🇲🇽 vs volk 🇨🇴', 'x', ['Volk 🇲🇽', 'volk 🇨🇴'])],
             {'ganador': 'volk 🇨🇴', 'ronda': 'final', 'batallas': [['Volk 🇲🇽', 'volk 🇨🇴']]}, {})[0]]
         == [('volk 🇨🇴', 'Volk 🇲🇽', 'volk 🇨🇴')]),
        ('la pregunta trae primero la última ronda, también lo que sí tiene ganador («· pasó X»)',
         ultima_ronda_de([{'ronda': 'semifinales', 'ladoA': 'CID', 'ladoB': 'DAN', 'ganador': 'CID'},
                          {'ronda': 'cuartos', 'ladoA': 'CID', 'ladoB': 'EVA', 'ganador': 'CID'}],
                         [('X', 'CUARTOS', 'FER vs GUS', 'x', ['FER', 'GUS']),
                          ('X', 'SEMIFINALES', 'ANA vs BEA', 'x', ['ANA', 'BEA'])])
         == ['semifinales: ANA vs BEA', 'semifinales: CID vs DAN · pasó CID', 'cuartos: FER vs GUS']),
        # 🔑 R5 (Dlx, 13/10/2026): el organizador, el staff o el host de ESE servidor no publica una de broma
        ('R5: con rol de organizador, staff o host en ESE servidor no es de broma; en otro servidor, o jurado, sí',
         llave_de_broma({'llaves': [_hb[2]]}, _con, [], 'DENME MODERADOR LPM', 'URBF', '29/09',
                        roles={'staff': {'C3': ['URBF']}}) is None
         and llave_de_broma({'llaves': [_hb[2]]}, _con, [], 'DENME MODERADOR LPM', 'URBF', '29/09',
                            roles={'organizador': {'C3': ['FFA']}, 'jurado': {'C3': ['URBF']}}) is not None
         and con_rol('C3', 'SR', {'host': {'C3': ['SR']}}) and not con_rol('', 'SR', {'host': {'': ['SR']}})
         # y el socio (14/10/2026): el dueño de la ACADEMIA no tiene rol de organizador
         and con_rol('C3', 'ACAD', {'socio': {'C3': ['ACAD']}})),
        ('ni de alguien que ya publicó una que se cargó, ni una de antes de la regla',
         llave_de_broma({'llaves': [dict(_hb[2], autor_id='B2')]}, _con, [], 'X', 'URBF', '29/09') is None
         and llave_de_broma({'llaves': [dict(_hb[2], cuando='2026-09-27T02:00:00+00:00')]}, _con, [],
                            'X', 'URBF', '27/09') is None),
        # 🔴 dos anuncios «PRITTY FREE» el mismo día (05/10/2026): la segunda llave lleva lo que agrega su título
        ('una llave cuyo anuncio se llama como el de otro evento del día lleva lo que agrega su título',
         nombre_propio({'llaves': [{'texto': '**__ ↱🉐 | CLASIFICATORIA 3 PRITTY FREE |  🉐 ↲__**\n\n'
                                              '**[•OCTAVOS DE FINAL•]**\n▪️ [Ana] 🆚 [Bea]'}]}, 'PRITTY FREE')
         == 'PRITTY FREE CLASIFICATORIA 3'),
        ('y si ningún renglón nombra al anuncio, la hora del anuncio',
         nombre_propio({'llaves': [{'texto': '`[ OCTAVOS ]`\n⌞Ana⌝ 🆚 ⌞Bea⌝'}]}, 'PRITTY FREE',
                       {'cuando': '2026-10-06T02:41:51'}) == 'PRITTY FREE 10:41 PM'),
        # 🔑 la llave sin título toma el nombre de su anuncio: la hora y, si hay dos, quién publicó (Dlx, 03/10/2026)
        ('una llave sin título es del anuncio de su servidor que arranca a esa hora (KISS OF SHINIGAMI, FFA)',
         (anuncio_de_llave(_gk, [_aviejo, _aotro, _ak])[0] or {}).get('msg_id') == 'K1'),
        ('con dos anuncios a esa hora, el que publicó la misma cuenta; si no hay cómo separarlos, ninguno',
         (anuncio_de_llave(_gk, [_ak2, _ak])[0] or {}).get('msg_id') == 'K1'
         and anuncio_de_llave(_gk, [_ak2, dict(_ak, autor_h='')])[0] is None
         and '2 anuncios' in anuncio_de_llave(_gk, [_ak2, dict(_ak, autor_h='')])[1]),
        ('un anuncio que ya tiene su llave no se lo lleva otra, y sin ninguno a esa hora, ninguno',
         anuncio_de_llave(_gk, [_ak], tomados={'K1'})[0] is None
         and anuncio_de_llave(_gk, [_aviejo, _aotro])[0] is None),
        ('la hora sola no respalda a quien nunca publicó una llave: la misma cuenta que el anuncio, sí',
         'otra cuenta' in (llave_de_broma(_gk, _con, [], 'KISS OF SHINIGAMI', 'FFA', '02/10',
                                          inferido=dict(_ak, autor_h='otra')) or '')
         and llave_de_broma(_gk, _con, [], 'KISS OF SHINIGAMI', 'FFA', '02/10', inferido=_ak) is None
         and 'no trae título' in (llave_de_broma(_gk, _con, [], '(sin titulo)', 'FFA', '02/10',
                                                 por_hora='ningún anuncio de FFA a esa hora') or '')),
        # 🔑 el podio con mención (Dlx, 28/09/2026: «A · sí, como las inscripciones»)
        ('el podio con una mención por puesto dice quién es cada uno (RAP EXHIBITION 1/8)',
         menciones_podio('• 1ER PUESTO: <@639> \n• 2DO PUESTO: <@535> \n• 3ER PUESTO: <@716>')
         == {1: '639', 2: '535', 3: '716'}),
        ('pero no el equipo con dos menciones, ni el MVP, ni un puesto con dos cuentas',
         menciones_podio('CAMPEÓN: <@1>🇨🇱&<@2>🇨🇴\n🥈 SUB-CAMPEÓN: <@3>\nM.V.P: <@4>\n'
                         '3ER PUESTO: <@5>\nTERCER LUGAR: <@6>') == {2: '3'}),
        ('y va contra la final: 1º el que ganó, 2º el otro; nunca un lado de equipo',
         podio_de_grupo({'llaves': [{'texto': '1ER PUESTO: <@639>\n2DO PUESTO: <@535>'}]},
                        [{'ronda': 'final', 'ladoA': 'ANTORCHA OLÍMPICA', 'ladoB': 'ZETA 🇩🇴',
                          'ganador': 'ANTORCHA OLÍMPICA'}], _nn) == {'antorchaolimpica': '639', 'zeta': '535'}
         and podio_de_grupo({'llaves': [{'texto': '1ER PUESTO: <@639>'}]},
                            [{'ronda': 'final', 'ladoA': 'A + B', 'ladoB': 'C + D', 'ganador': 'A + B'}],
                            _nn) == {}),
        # 🔑 lo demás que la llave dice de quién es quién (01/10/2026)
        ('`NOMBRE <@id>` en cualquier renglón del podio: el MVP, dos terceros, «SEGUNDO» sin PUESTO',
         menciones_con_nombre('TERCER LUGAR: 🇦🇷EZEE <@3>🇦🇷\n🉐 𝄆 **__3ER PUESTO:__** OKAM🇨🇷/MASINO🇨🇱 <@1>/<@2>\n'
                              '# SEGUNDO <:T:9> : BLOODY 🇨🇴 <@4>\nMVP: MATI CERNA🇦🇷 <@5>')
         == {'ezee': '3', 'okam': '1', 'masino': '2', 'bloody': '4', 'maticerna': '5'}),
        ('pero no una batalla con menciones, ni dos nombres para una mención',
         menciones_con_nombre('[<@1>🇪🇨] 🈯 **[<@2>🇺🇾]**\nCAMPEÓN: A + B <@7>') == {}),
        ('y el grupo junta lo de sus llaves: la mención que pasó y el nombre que creció',
         identidad_de_grupo({'llaves': [{'texto': 'MVP: SOL🇵🇪 <@8>', '_cambios': [
             ('mencion', '9', 'SHULIOT🇦🇷'), ('crece', 'MATI🇦🇷', 'MATICERNA🇦🇷')]}]})
         == {'menciones': {'sol': '8', 'shuliot': '9'}, 'crece': [['MATI🇦🇷', 'MATICERNA🇦🇷']]}),
        ('… y el que pasó de ronda por parecido, una vez aunque lo digan dos llaves del grupo (SIX SEVEN STYLE, #582)',
         identidad_de_grupo({'llaves': [{'texto': '', '_cambios': [('parecido', 'Btrx', 'botrax')]},
                                        {'texto': '', '_cambios': [('parecido', 'Btrx', 'botrax')]}]})
         == {'parecido': [['Btrx', 'botrax']]}),
        ('el que pasó octavos escrito como mención no es walk-in (MARRUECOS)',
         not any('Walk-in' in f['notas'] for f in fwm)),
        ('… y sin los nombres de la mención lo era: la prueba mide algo',
         any('Walk-in 1: PROVENZA' in f['notas'] for f in fwm0)),
        ('la misma persona con otro nombre pasa de ronda: «Park-Ji Sung» es Oasis (Dos Generaciones Vol 2)',
         _oc and _oc[0][2] == 'Oasis🇨🇱' and 'Oasis🇨🇱' in _oc[0][1] and 'Park-Ji Sung🇰🇷' not in _oc[0][1]),
        ('… y en cuartos no es walk-in: el campeón cobra entero',
         not any('Walk-in' in f['notas'] for f in fpj)),
        ('… y sin saber quién es quién, como antes: sin ganador y walk-in (la prueba mide algo)',
         _oc0 and _oc0[0][2] is None and any('Walk-in 1: Oasis' in f['notas'] for f in fpj0)),
        ('… pero el nombre que ya es de otro por su propio nombre no se le da a nadie más',
         _ox and _ox[0][2] is None),
        ('… y un nombre de dos personas de la Lista no es de ninguna',
         _sol == frozenset()),
        ('un tipeo de su propio nombre no es anotar a otros: «PHOBOS» y «Phobia» son @fobosrap17 en FFA (#610)',
         _s30.get('phobos') == {'id:721593404726968451'} and _s30.get('phobia') == {'id:721593404726968451'}
         and _q30[0] == _q30[1] == frozenset({'id:721593404726968451'})),
        ('… pero no para un «PHOBOS 🇵🇪»: lo que entró por un tipeo va con su bandera',
         _q30[2] == frozenset() and _b30.get(('phobos', 'id:721593404726968451')) == frozenset(['🇲🇽'])),
        ('… ni la cuenta de DARK ANGEL: «Infected» es de Infecte, otra fila con otra cuenta (sin eso entraba)',
         'infected' not in _s30 and 'incfected' not in _s30 and _s30b.get('infected') == {'id:1451400270264274944'}),
        ('… y Player y Steven siguen siendo alguien que anota a otros',
         'player' not in _s30 and 'steven' not in _s30 and 'player' not in _s30b),
        ('el resguardo del historial frena a MAT MC: otra cuenta se anotó «Matito» (FDS); sin él, entraba',
         'mato' not in _s30m and 'matito' not in _s30m and _s30m0.get('matito') == {'id:1555731451180482560'}),
        ('la otra cuenta de Shadow no es «otra»: con sus hermanas, «Shadou» sigue siendo de él',
         _s30h.get('shadou') == {'id:1548906948307451906'} and 'shadou' not in _s30h0),
        ('la grafía nueva mira todos los servidores, como decidir: «ojos melancólicos» (CH) no es Soulb, que en FFA anota '
         'a Abel y Animus', 'ojosmelancolicos' not in _s30s and _s30s0.get('ojosmelancolicos') == {'id:645308964141137952'}),
        ('un nombre de dos letras no es de nadie, salvo que Dlx haya dicho de quién: «za» es Provenza',
         _za == (frozenset({'id:5'}), frozenset())),
        ('la final sin campeón la decide #veredictos: hay campeón y la fila lo dice (POESÍA CRUDA)',
         tiene_campeon(fpc) and any(f['ronda'] == 'final' and E.norm(f['ganador']) == 'pichulamc'
                                    and 'veredictos' in f['notas'] for f in fpc)
         and not any(str(d[1]).upper() == 'FINAL' for d in dpc)),
        ('… y sin el veredicto, como antes: sin campeón y la pregunta a ✅ Decidir (la prueba mide algo)',
         not tiene_campeon(fpc0) and any(str(d[1]).upper() == 'FINAL' for d in dpc0)),
        ('… pero si alguien ya la contestó en ✅ Decidir, manda su respuesta: el veredicto no se mira y la final queda '
         'para esa decisión (POESÍA CRUDA: el organizador contestó Riferian el 12/10)',
         not any(f['ronda'] == 'final' and 'veredictos' in f['notas'] for f in fpcd)
         and any(str(d[1]).upper() == 'FINAL' for d in dpcd)),
        ('🎟️ el cupo cedido: la semi es de Kochi, que cobra su ronda, y Riferian —que siguió— queda como revivido',
         _cedidos[0][0].startswith('Kochi') and 'siguió Riferian' in _cedidos[0][1] and 'cobra: Kochi' in _cedidos[0][1]
         and 'Revivido: Riferian' in _cedidos[0][1]),
        ('… y no con un voto suelto, un veredicto del lector viejo, uno que fue a réplica ni si ya lo contestó alguien',
         all(g.startswith('Riferian') and 'cupo' not in n for g, n in _cedidos[1:])),
        ('la llave de #votaciones es ESTE evento y reemplaza a la del organizador',
         bool(_V) and tiene_campeon(_fver)),
        ('… y manda lo que se jugó: ACH no peleó, y en el de tres pasó Six solo (Abyssus cae ahí)',
         not any('ACH' in (f['ladoA'], f['ladoB']) for f in _fver)
         and any(f['ronda'] == 'octavos' and f['ganador'] == 'Six' and f['ladoB'] == 'Abyssus' for f in _fver)),
        ('… pero la que empieza a mitad del evento no reemplaza a nadie', _V2 is None),
        ('RANKED 2 (FDS, #632): la de #veredictos guardada sin el «PLAY-OFF» del organizador sigue mandando, con la '
         'previa adelante: SOSATR y Nxuz entran por los filtros y los cuartos son los que se votaron',
         bool(_V_po) and [b[0] for b in _V_po['batallas']] == ['FILTROS', 'CUARTOS', 'CUARTOS', 'FINAL']
         and [b[3] for b in _V_po['batallas'][1:]] == ['veredicto'] * 3
         and sorted(f['ladoB'] for f in _f_po if f['ronda'] == 'filtros') == ['Nxuz', 'Sosatr']
         and tiene_campeon(_f_po)),
        ('… y la que empieza más adelante que la segunda ronda sigue sin reemplazar a nadie', _V_po2 is None),
        ('RANKED 2 (#632) con la réplica: «REPLICA : RAIZER» no es nadie, ni leída hoy ni guardada de antes de la '
         'regla —sin el cuarto de más, y con las 7 personas de la llave, no 8—',
         bool(_f_rp) and _f_rp == _f_rpg
         and not any('REPLICA' in (f['ladoA'] + f['ladoB']).upper() for f in _f_rp)
         and sorted((f['ladoA'], f['ladoB']) for f in _f_rp if f['ronda'] == 'cuartos')
         == [('DIOS', "4'C"), ('DIOS', 'RAIZER'), ('MCAREPA', 'IZAYA')]
         and {f['participantes'] for f in _f_rp} == {7}),
        ('… y sin fundirla, la guardada traía el cuarto de más y contaba 8 (la prueba mide algo)',
         any('REPLICA' in (f['ladoA'] + f['ladoB']).upper() for f in _f_rpc)
         and {f['participantes'] for f in _f_rpc} == {8}),
        ('#556 (FFA, 01/11): la de #votaciones sin el octavo de seis ni dos cuartos no reemplaza a la del organizador',
         _r556[0] is None and [m[0] for m in _r556[1]] == ['recortada'] and 'le faltan 3 batallas' in _r556[1][0][1]),
        ('#564 (URBF, 03/11): sin la triple de Miniboy, Dominik y Lizeninn, tampoco',
         _r564[0] is None and [m[0] for m in _r564[1]] == ['recortada'] and 'Miniboy' in _r564[1][0][1]),
        ('#632 (FDS, 13/11) queda como Dlx lo aprobó: la ① sin Izaya es un walk-over y manda la de #veredictos',
         _r632[0] is not None and not _r632[1]),
        ('… y su «REPLICA : RAIZER» no es una batalla más de los cuartos',
         _r632[2] is not None and len([b for b in batallas_sin_replica(_r632[2]) if b[0] == 'CUARTOS']) == 3
         and len([b for b in _r632[2]['batallas'] if b[0] == 'CUARTOS']) == 4),
        ('… y no completa el 75 % de la 1.ª ronda: dos cuartos y una réplica no reemplazan a cuatro cuartos',
         _rrep[2] is not None and E.completa(_rrep[2]) and _rrep[0] is None),
        ('si le falta una que se jugó Y trae una que el organizador no tiene, no se adivina: a ✅ Decidir',
         _rdos[0] is None and [m[0] for m in _rdos[1]] == ['dos'] and 'tercer lugar: Caro 🆚 Gabo' in _rdos[1][0][1]),
        ('… y con una réplica, a la que le falta una que se jugó: recortada, no «dos» (la réplica no sobra)',
         _rrp[0] is None and [m[0] for m in _rrp[1]] == ['recortada']),
        ('… y lo que Dlx elige manda: «veredictos» la carga, «organizador» no pregunta más (también como función)',
         _eldos[0] is not None and _eldos[1] is None and _eldos[2] is not None),
        ('«ronda siguiente» con los nombres anotados: del de tres de #556 pasan BLITZ y Mr Still Ballin, no BLITZ solo',
         len(getattr(_oct(_hrs, 'BLITZ 🇮🇱'), 'pasan', None) or []) == 2 and _oct(_hrs, 'BLITZ 🇮🇱')[2] is None),
        ('… sin la inscripción, como antes: BLITZ solo (la prueba mide algo)', _oct(_hrs0, 'BLITZ')[2] == 'BLITZ'),
        ('… y la de cuatro con voto no se toca: erian ganó y nc vuelve como revivido',
         _oct(_hrs, 'erian')[2] == 'erian' and not getattr(_oct(_hrs, 'erian'), 'pasan', None)),
        ('filtros con nombres y sin batallas: se descarta',
         fase_sin_batallas('# COPA\nFILTROS\nAna\nBeto\nCaro\nDani\n'
                           'SEMIFINALES\nAna vs Beto\nCaro vs Dani\n'
                           'FINAL\nAna vs Caro') == 'FILTROS'),
        ('filtros CON batallas: cuenta',
         fase_sin_batallas('FILTROS\nAna vs Beto\nCaro vs Dani\n'
                           'FINAL\nAna vs Caro') is None),
        # ⚽ la FASE DE GRUPOS del MUNDIALITO de LCW (17/10/2026): ⚽ dice quién pasa; los demás cayeron en su grupo, se
        # cuentan para la escala, el que está en dos grupos va una vez y «Grupo 1» no es el nombre del evento
        ('fase de grupos: los que cayeron entran, una vez cada uno, y «Grupo 1» no es un título',
         [(f['ronda'], f['ladoB']) for f in filas_de(
             {'texto': '### 🏆 Grupo 1\n* TROT\n* PANCHOK ⚽️\n* DREXX\n### 🏆 Grupo 2\n* LVEL\n* ERIAN ⚽️\n* MAKMAH\n'
                       '### 🏆 Grupo 3\n* LVEL\n* JUPITER ⚽\n* CALIZ\n### SEMIS\nPANCHOK vs ERIAN\n### FINAL\n'
                       'PANCHOK vs JUPITER\n# 🏆: PANCHOK', 'guild': '', 'servidor': 'x'}, 'MUNDIALITO', '17/10')[0]
          if f['ronda'] == 'fase de eliminación'] == []  # sin servidor conocido no deja filas: se mira la fase sola
         and [(g, n, p) for g, n, p in E.grupos_de('### Grupo A\n* a ⚽\n* b\n* c\n### Grupo B\n* d\n* e ✅\n* f\n'
                                                   '# FINAL\na vs e')] == [('A', 'a', True), ('A', 'b', False),
                                                                           ('A', 'c', False), ('B', 'd', False),
                                                                           ('B', 'e', True), ('B', 'f', False)]
         and E.grupos_de('### Grupo 1\n* a\n* b\n# FINAL\na vs b') is None
         and titulo('### 🏆 Grupo 1\n* TROT\n* PANCHOK ⚽️\n* DREXX\n### 🏆 Grupo 2\n* A ⚽\n* B\n* C\n# FINAL\nA vs PANCHOK')
         is None and TITULO_GENERICO.fullmatch('Grupo 1') and not TITULO_GENERICO.fullmatch('COPA DE GRUPOS LCW')),
        ('una fase cypher con gente: se descarta',
         fase_sin_batallas('FASE CYPHER\n<@1> <@2> <@3>\nFINAL\nAna vs Beto')
         == 'CYPHER'),
        ('un evento que se LLAMA cypher y trae llave: cuenta (§14.2)',
         fase_sin_batallas('CYPHER KINGS VOL 2\nAna, Beto, Caro, Dani\n'
                           'SEMIFINALES\nAna vs Beto\nCaro vs Dani\n'
                           'FINAL\nAna vs Caro') is None),
        ('los inscriptos antes de la primera ronda no son una fase',
         fase_sin_batallas('# COPA\nInscriptos: Ana, Beto, Caro, Dani\n'
                           'SEMIFINALES\nAna vs Beto\nCaro vs Dani') is None),
        ('una llave rumbo al Interserver se reconoce',
         bool(INTERSERVER.search('# CLASIFICATORIO INTER-SERVER'))
         and not INTERSERVER.search('# COPA INTERNACIONAL')),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 EL SORTEO REHECHO: DESGRACIAS EN TOKYO VOL 15 MULTIVERSE (28/09/2026),
    # los dos mensajes de verdad, recortados a los octavos
    print('\n  el sorteo que el organizador rehízo')
    _t = lambda x: E.traducir(E.plano(x))                            # noqa: E731
    vieja = _t('# DESGRACIAS EN TOKYO VOL 15 MULTIVERSE\n# ▪️ [•OCTAVOS DE FINAL•]\n'
               '▪️   [TUSICARIO 🇨🇱 + KOREY 🇨🇱] 🆚 [JUASMIO 🇨🇴]\n'
               '▪️   [YINN 🇲🇦 + VELATZ 🇨🇱 + PROVENZA 🇺🇲] 🆚 [TEITO  🇨🇴]\n'
               '▪️   [PARK JI SUNG 🇰🇷] 🆚 [LIAM 🇺🇾]\n'
               '▪️   [MAJIZTRAL 🇨🇴] 🆚 [BOOTRAX HUMILDE 🇵🇪 + TROT 🇪🇦]\n'
               '▪️   [OG 🇻🇪] 🆚 [CINEXFILO 🇻🇪]\n▪️   [] 🆚 []')
    nueva = _t('# DESGRACIAS EN TOKYO VOL 15 MULTIVERSE\n# ▪️ [•OCTAVOS DE FINAL•]\n'
               '▪️   [SNOW 🇨🇴] 🆚 [ABYSSUS 🇨🇦]\n'
               '▪️   [PRAISERIZA 🇻🇪] 🆚 [BOOTRAX HUMILDE 🇵🇪 + TROT 🇪🇸]\n'
               '▪️   [OG 🇻🇪] 🆚 [VELATZ 🇨🇱 + YINN 🇲🇦 + PROVENZA 🇺🇸]\n'
               '▪️   [TUSICARIO 🇨🇱 + KOREY 🇨🇱] 🆚 [CINEXFILO 🇻🇪]\n'
               '▪️   [TEITO 🇨🇴 + MAJIZTRAL 🇨🇴] 🆚 [JUASMIO 🇨🇴]\n'
               '▪️   [LIAM 🇺🇾] 🆚 [PARK JI SUNG 🇰🇷]\n▪️   [MHS 🇦🇷] 🆚 []')
    hv = {'texto': vieja, 'cuando': '2026-09-28T17:14:00+00:00'}
    hn = {'texto': nueva, 'cuando': '2026-09-28T17:33:00+00:00'}
    llena = _t(nueva + '\n# ▪️ [•CUARTOS DE FINAL•]\n▪️   [SNOW 🇨🇴] 🆚 [OG 🇻🇪]')
    semis = _t('# DESGRACIAS EN TOKYO VOL 15 MULTIVERSE\n# ▪️ [•SEMI - FINAL•]\n'
               '▪️   [SNOW 🇨🇴] 🆚 [LIAM 🇺🇾]')
    casos = [
        ('otro sorteo de la misma ronda: se queda la llave nueva',
         sin_sorteos_viejos([hv, hn]) == [hn] and hv.get('_sorteo_viejo')),
        ('la misma llave reposteada se sigue juntando',
         len(sin_sorteos_viejos([dict(hn, cuando='2026-09-28T17:40:00+00:00'), hn])) == 2),
        ('la misma llave, más llena, también',
         len(sin_sorteos_viejos([hn, {'texto': llena, 'cuando': '2026-09-28T19:00:00+00:00'}])) == 2),
        ('y la mitad de una llave partida, que empieza en otra ronda, no se toca',
         len(sin_sorteos_viejos([hn, {'texto': semis, 'cuando': '2026-09-28T20:00:00+00:00'}])) == 2),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔒 LO YA CARGADO CON LA DE #VEREDICTOS NO CAMBIA SOLO (20/11/2026, #556 «la palera del edi», FFA, 01/11): el
    # link guardado en `datos/llaves_t1.json` es el de #votaciones, y la del organizador pagaría otra cosa
    print('\n  lo ya cargado con la de #veredictos')
    _vch, _ffa_g = '1487206164864438513', '1468472442925092958'
    _l556 = {'n': 556, 'nombre': 'la palera del edi', 'sv': 'FFA', 'fecha': '01/11',
             'links': ['https://discord.com/channels/%s/%s/1566317222245310496' % (_ffa_g, _vch)],
             'tabla': [['Over', 'Campeón', 4375], ['makmah', 'Subcampeón', 3000], ['geoka', 'Semifinal', 1250]]}
    _g556 = {'llaves': [{'guild': _ffa_g, 'canal_id': '1487207377601040516', 'msg_id': '1566300000000000000'}]}
    _desp = lambda f, ll: {'over': 10000, 'makmah': 7500, 'geoka': 5250, 'kravitz': 1250}   # noqa: E731
    _igual = lambda f, ll: {'over': 4375, 'makmah': 3000, 'geoka': 1250}                     # noqa: E731
    _tb = lambda **kw: traba_de_veredictos('la palera del edi', 'FFA', '01/11', kw.pop('g', _g556), [],  # noqa: E731
                                           cargadas=kw.pop('cargadas', [_l556]), canales=kw.pop('canales', {_vch}),
                                           puntos=kw.pop('puntos', _desp), **kw)
    _t_si = _tb()
    casos = [
        ('#556 (FFA, 01/11): cargada con la de #votaciones y la del organizador pagaría otra cosa: se retiene y se '
         'pregunta, con los puntos de antes y de después',
         _t_si[0] and '8.625 pts entre 3 personas' in _t_si[1] and '24.000 pts entre 4 personas' in _t_si[1]),
        ('… Dlx eligió la del organizador: se carga; eligió la de #veredictos: queda la cargada, sin preguntar otra vez',
         _tb(elegida='organizador') == (False, '') and _tb(elegida='veredictos') == (True, '')),
        ('… si el motor paga exactamente lo mismo a cada uno, no hay nada que preguntar; si no lo pudo calcular, se '
         'retiene igual',
         _tb(puntos=_igual) == (False, '') and _tb(puntos=lambda f, ll: None)[0]
         and 'otra cosa' in _tb(puntos=lambda f, ll: None)[1]),
        ('… y por el LINK guardado, no por la memoria de #veredictos (vence a los 21 días): sin la llave de los jueces '
         'en la lectura, igual se retiene',
         traba_de_veredictos('la palera del edi', 'FFA', '01/11', _g556, [], elegida=None, cargadas=[_l556],
                             canales={_vch}, puntos=_desp)[0]),
        ('no es de #veredictos si el link es de la llave de este grupo (FDS publica algunas en su #veredictos), si el '
         'canal no es un #veredictos o si no está cargado',
         _tb(g={'llaves': [{'guild': _ffa_g, 'canal_id': _vch, 'msg_id': '1566317222245310496'}]}) == (False, '')
         and _tb(canales={'1'}) == (False, '') and _tb(cargadas=[dict(_l556, fecha='02/11')]) == (False, '')
         and _canal_de(_l556['links'][0]) == _vch and _canal_de('x') == ''),
        # ⚠️ y la respuesta de Dlx se busca con la MISMA clave con que se anota la pregunta: el servidor de la primera llave
        # que cuenta, aunque el grupo empiece con una de un servidor que no (20/11/2026)
        ('la clave de «Dos llaves» es el servidor de la primera llave que CUENTA, no el de la primera del grupo',
         ligas_de({'llaves': [{'guild': '123'}, {'guild': _ffa_g}]}) == ['FFA'] and ligas_de({'llaves': []}) == []),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 👯 DUO STYLE (DDS, 06/11/2026): la llave en imágenes, leída como duplas (`escuchar.duplas_de_imagen()`), con lo que
    # la IA devolvió de verdad de sus tres imágenes que son llave. Ver `sin_imagenes_viejas()` y `con_mas()`
    print('\n  DUO STYLE: una llave de duplas en cinco imágenes')
    _dds, _bom = '1443770831598649528', E.pares_con_x(E.DUO_STYLE_AFICHES)
    _ms_id = lambda m: datetime.datetime.fromtimestamp(((int(m) >> 22) + 1420070400000) / 1000.0,   # noqa: E731
                                                       datetime.timezone.utc).isoformat()
    _imgs = [{'texto': E.duplas_de_imagen(E.traducir(E.plano(E.juntar_rondas(E.sin_vacios(t)))), _bom),
              'guild': _dds, 'servidor': 'DDS', 'msg_id': m, 'cuando': _ms_id(m), 'fecha': '06/11', 'imagen': True}
             for m, t in sorted(E.DUO_STYLE_IA.items(), reverse=True)]
    _gd = agrupar([dict(h) for h in _imgs])
    # las filas salen de la más nueva (`sin_imagenes_viejas()`), que corre DESPUÉS de agrupar
    _gn = sin_imagenes_viejas(_gd[0]) if len(_gd) == 1 else {'llaves': [{}], 'plantel': set(), '_viejas': []}
    _ul = _gn['llaves'][0]
    _fd, _dd, _sd = filas_de(dict(_ul), nombre='DUO STYLE', fecha='06/11', gente_grupo=_gn['plantel']) \
        if _ul.get('texto') else ([], [], {})
    _con = dict(_ul, texto=(_ul.get('texto') or '') + '\nCAMPEÓN: CHASE + MCO')
    _fc = filas_de(_con, nombre='DUO STYLE', fecha='06/11', gente_grupo=_gn['plantel'])[0] if _ul.get('texto') else []
    # 🔴 y la IDENTIDAD sale de TODAS las imágenes (20/11/2026): una llave de 1 contra 1 en dos imágenes, la misma gente
    # y las mismas rondas; la vieja a las 11:40 PM ET del 06/11 con su título, la nueva a las 00:41 ET del 07/11 sin él.
    # Con el filtro adentro de `agrupar()` el evento pasaba a ser «(sin titulo)» del 07/11
    _cp = 'OCTAVOS\nANA 🆚 BETO\nCARO 🆚 DANI\nEZE 🆚 FER\nGALA 🆚 HUGO\nCUARTOS\nANA 🆚 CARO\nEZE 🆚 GALA\n'
    _gid = agrupar([{'texto': 'COPA PRUEBA\n' + _cp, 'guild': _dds, 'servidor': 'DDS', 'msg_id': '1',
                     'cuando': '2026-11-07T04:40:00+00:00', 'fecha': '06/11', 'imagen': True},
                    {'texto': _cp, 'guild': _dds, 'servidor': 'DDS', 'msg_id': '2',
                     'cuando': '2026-11-07T05:41:00+00:00', 'fecha': '07/11', 'imagen': True}])
    # 🏆 y un evento chico de un servidor que pide 8 (DDS suma sólo a la Temporada), en dos imágenes: no suma NINGUNA.
    # Con el filtro adentro de `agrupar()`, la vieja quedaba fuera de «chicas» y sumaba sola
    _ch6 = 'OCTAVOS\nANA 🆚 BETO\nCARO 🆚 DANI\nEZE 🆚 FER\nCUARTOS\nANA 🆚 CARO\nFINAL\nANA 🆚 EZE\nCAMPEÓN: ANA\n'
    _si6, _no6 = no_suman([{'texto': 'VIEJA\n' + _ch6, 'guild': _dds, 'servidor': 'DDS', 'msg_id': '3',
                            'cuando': '2026-11-07T01:00:00+00:00', 'imagen': True},
                           {'texto': 'NUEVA\n' + _ch6, 'guild': _dds, 'servidor': 'DDS', 'msg_id': '4',
                            'cuando': '2026-11-07T02:00:00+00:00', 'imagen': True}], fuera=set(), solo_temp={_dds})
    _miembros = [q.strip() for f in _fd for x in (f['ladoA'], f['ladoB']) for q in re.split(r'[+,]', x)]
    casos = [
        ('las tres imágenes que son llave son UN evento, y las filas salen de la más nueva (10:45 PM)',
         len(_gd) == 1 and len(_gd[0]['llaves']) == 3 and len(_gn['llaves']) == 1 and len(_gn['_viejas']) == 2
         and _ul.get('msg_id') == '1568471424459345951'),
        # ⚠️ «BLACK DMON» SÍ existe (Black Dmon 🇪🇨🇺🇸): lo leyó bien la imagen vieja de las 8:44 PM, y la que se queda
        # lo leyó «BLACK DIWON». Hace falta el alias antes de cargar DUO STYLE (`sin_imagenes_viejas()`)
        ('… y el plantel son las 32 personas de las 16 duplas, sin «REPLUSAN», «RAUBLES» ni «BLACKDMAN»',
         len(_gn['plantel']) == 32 and not {'replusan', 'raubles', 'blackdman'} & _gn['plantel']),
        ('la identidad sale de TODAS las imágenes: la nueva de después de medianoche y sin título no le cambia la fecha '
         'ni el nombre (COPA PRUEBA, 06/11)',
         len(_gid) == 1 and fecha_de(_gid[0]) == '06/11' and nombre_de(_gid[0]) == 'COPA PRUEBA'
         and len(sin_imagenes_viejas(_gid[0])['llaves']) == 1),
        ('un evento de 6 en dos imágenes, en un servidor que pide 8: no suma ninguna de las dos',
         _si6 == [] and sorted(h['msg_id'] for h in _no6) == ['3', '4']),
        ('14 batallas con su ganador (8 octavos, 4 cuartos, 2 semis) y la final, sin campeón escrito, a preguntar',
         len(_fd) == 14 and [d[1] for d in _dd] == ['FINAL'] and all(f['ganador'] == f['ladoA'] for f in _fd)),
        ('… con el campeón, 15: CHASE + MCO ganan la final',
         len(_fc) == 15 and any(f['ronda'] == 'final' and E.norm(f['ganador']) in ('chasemco', 'mcochase') for f in _fc)),
        ('nadie se llama «X Jeixder»: la inscripción «LSD 🇵🇪 X Jeixder 🇵🇪» es una dupla',
         _miembros and not any(re.match(r'(?i)x\s', q) for q in _miembros)
         and con_mas('LSD 🇵🇪 X Jeixder 🇵🇪') == 'LSD 🇵🇪 + Jeixder 🇵🇪'
         and con_mas('Ozu 🇺🇾 x Havo 🇺🇾') == 'Ozu 🇺🇾 + Havo 🇺🇾'
         and con_mas('27 🇺🇸 Piyi 🇲🇽') == '27 🇺🇸 + Piyi 🇲🇽' and con_mas('Rex x Ana') == 'Rex x Ana'),
        # la mitad de una llave publicada en otra imagen no es una imagen vieja: su gente no está en la otra mitad
        ('dos mitades de una llave en dos imágenes se quedan las dos',
         len(sin_imagenes_viejas({'plantel': set(), 'llaves': [
             dict(_imgs[0], texto='OCTAVOS\nANA + BETO 🆚 CARO + DANI\nEZE + FER 🆚 GALA + HUGO\nCUARTOS\n'
                                  'ANA + BETO 🆚 EZE + FER'),
             dict(_imgs[1], texto='OCTAVOS\nIVO + JUAN 🆚 KIKE + LUZ\nMAX + NOE 🆚 OLGA + PIA\nCUARTOS\n'
                                  'IVO + JUAN 🆚 MAX + NOE')]})['llaves']) == 2),
        ('y una llave de texto nunca se va por esto: se edita, no se repite',
         len(sin_imagenes_viejas({'plantel': set(), 'llaves': [dict(h, imagen=False) for h in _imgs]})['llaves']) == 3),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 DOS EVENTOS CON LA MISMA GENTE (FMS Ceuta, 16/11/2026): PUERTA MAGICA del 23/09 y YYY891 del 24/09, recortadas
    print('\n  dos eventos jugados con la misma gente, en días distintos')
    _ceu = '1513624656538636459'
    puerta = _t('# PUERTA MAGICA\n\nCuartos de final\n\n[Trot🇪🇸 ] VS [Teito🇨🇴 ]\n[Andy🇻🇪 ] VS [Marcos🇪🇸 ]\n'
                '[Lvel🇻🇪 ] VS [Krish🇪🇸 ]\n\n Semis \n\n[Trot🇪🇸 ] VS [Krish🇪🇸 ]\n[Marcos🇪🇸 ] Vs [Andy🇻🇪 ]\n\n'
                'FINAL\n\n[Trot🇪🇸 ]VS [Marcos🇪🇸 ]\n\nCAMPEON🏆 Trot🇪🇸\nSUB CAMPEON🥈 Marcos🇪🇸')
    yyy = _t('# YYY891\n\n`CUARTOS`.\n\n[KRISH🇪🇸 ] VS [MARCOS🇪🇸 ]\n[KYRON🇨🇴 ] VS [ANDY🌹 ]\n[TROT🇪🇸 ] VS [LVEL🇻🇪 ]\n\n'
             '`SEMI FINAL`\n\n[MARCOS🇪🇸 ] VS [KYRON🇨🇴 ]\n[TROT🇪🇸 ] VS [ANDY🌹 ]\n\n`FINAL`\n\n[MARCOS🇪🇸 ] VS [TROT🇪🇸 ]\n\n'
             '`CAMPEON🏆`\n- TROT🇪🇸\n\n`SUB CAMPEON🥈`\n- MARCOS🇪🇸')
    sin_final = _t('# YYY891\n\n`CUARTOS`.\n\n[KRISH🇪🇸 ] VS [MARCOS🇪🇸 ]\n[KYRON🇨🇴 ] VS [ANDY🌹 ]\n[TROT🇪🇸 ] VS [LVEL🇻🇪 ]')
    _p = lambda tx, c: {'texto': tx, 'guild': _ceu, 'cuando': c}                  # noqa: E731
    _dia1, _dia2, _horas = '2026-09-23T17:03:00+00:00', '2026-09-24T16:31:00+00:00', '2026-09-23T19:03:00+00:00'
    casos = [
        ('las dos tienen la misma gente (si no, el caso no prueba nada)',
         parecido(plantel(puerta), plantel(yyy)) >= IGUAL),
        ('cada una con su final jugada, a 23 h: son dos eventos', len(agrupar([_p(puerta, _dia1), _p(yyy, _dia2)])) == 2),
        ('la misma llave reposteada a las 2 h se sigue juntando',
         len(agrupar([_p(yyy, _dia1), _p(yyy, _horas)])) == 1),
        ('y una partida en dos días —la final en un solo mensaje— también',
         len(agrupar([_p(sin_final, _dia1), _p(yyy, _dia2)])) == 1),
    ]
    # 🔑 la llave sin título de un servidor que no suma toma el nombre de su anuncio (ESTACION FANTASMAL, 21/10)
    _an = [{'servidor': 'CEU', 'nombre': 'ESTACION FANTASMAL', 'cuando': '2026-10-21T15:59:00+00:00', 'msg_id': 'A1',
            'autor_h': 'k'}]
    _gs = {'llaves': [{'texto': '[Filtros]\n[Marcos] vs [Krish]', 'guild': _ceu, 'cuando': '2026-10-21T16:02:00+00:00',
                       'msg_id': 'L1'}]}
    _tom = set()
    casos += [
        ('una llave sin título toma el nombre de su anuncio', nombre_por_anuncio(_gs, {}, _an, _tom) == 'ESTACION FANTASMAL'
         and _tom == {'A1'}),
        ('pero no el de un anuncio que ya tiene su llave', nombre_por_anuncio(_gs, {}, _an, {'A1'}) is None),
        ('y el nombre que ya se le dio manda', nombre_por_anuncio(_gs, {'L1': {'nombre': 'OTRO'}}, _an, set()) == 'OTRO'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 DOS EVENTOS CON EL MISMO TÍTULO EL MISMO DÍA (FRZ, 27/10/2026: las tres IRLANDA FREESTYLE del #533, recortadas;
    # y las clasificatorias de DDF del 14/11). Ver `choques_de_titulo()`
    print('\n  dos eventos con el mismo título el mismo día')
    _frz = '838593179187544064'

    def _irl(c, s, f, camp, tit='<:IrlandaFreestyle:1> **- | IRLANDA FREESTYLE | -** <:IrlandaFreestyle:1>'):
        return (tit + '\n## <:IrlandaFreestyle:1>  - | CUARTOS | -\n' + c + '\n <:IrlandaFreestyle:1> - | SEMIFINAL | -\n'
                + s + ('\n## 🏆 - | FINAL | - 🏆\n' + f + '\n\n🏆 | Campeón: ' + camp if f else ''))
    _i1 = _irl('⌞**Ana**⌝vs⌞Bea⌝\n⌞**Cid**⌝vs⌞Dan⌝\n⌞**Eva**⌝vs⌞Fer⌝\n⌞**Gus**⌝vs⌞Hal⌝',
               '⌞**Ana**⌝vs⌞Cid⌝\n⌞**Eva**⌝vs⌞Gus⌝', '⌞**Ana**⌝vs⌞Eva⌝', 'Ana')
    _i2 = _irl('⌞**Ana**⌝vs⌞Ivo⌝\n⌞**Jon**⌝vs⌞Kai⌝\n⌞**Leo**⌝vs⌞Max⌝\n⌞**Ned**⌝vs⌞Oto⌝',
               '⌞**Ana**⌝vs⌞Jon⌝\n⌞**Leo**⌝vs⌞Ned⌝', '⌞**Ana**⌝vs⌞Leo⌝', 'Ana')
    _i3 = _irl('⌞**Pia**⌝vs⌞Qui⌝\n⌞**Rui**⌝vs⌞Sol⌝\n⌞**Teo**⌝vs⌞Uma⌝\n⌞**Val**⌝vs⌞Wil⌝',
               '⌞**Pia**⌝vs⌞Teo⌝\n⌞**Rui**⌝vs⌞Val⌝', '⌞**Pia**⌝vs⌞Rui⌝', 'Pia')
    # una llave en dos mensajes: las rondas en uno, la final en otro (la gente del segundo está toda en el primero)
    _p1 = _irl('⌞**Ana**⌝vs⌞Bea⌝\n⌞**Cid**⌝vs⌞Dan⌝\n⌞**Eva**⌝vs⌞Fer⌝\n⌞**Gus**⌝vs⌞Hal⌝', '⌞Ana⌝vs⌞Cid⌝\n⌞Eva⌝vs⌞Gus⌝', '', '')
    _p2 = ('<:IrlandaFreestyle:1> **- | IRLANDA FREESTYLE | -** <:IrlandaFreestyle:1>\n - | SEMIFINAL | -\n'
           '⌞**Ana**⌝vs⌞Cid⌝\n⌞**Eva**⌝vs⌞Gus⌝\n## 🏆 - | FINAL | - 🏆\n⌞**Ana**⌝vs⌞Eva⌝\n\n🏆 | Campeón: Ana')
    _fin = ('<:IrlandaFreestyle:1> **- | IRLANDA FREESTYLE | -** <:IrlandaFreestyle:1>\n## 🏆 - | FINAL | - 🏆\n'
            '⌞**Pia**⌝vs⌞Rui⌝\n\n🏆 | Campeón: Pia')
    _ia = [{'servidor': 'FRZ', 'nombre': 'IRLANDA FREESTYLE', 'cuando': c, 'msg_id': m, 'autor_h': 'ceko'}
           for c, m in (('2026-10-27T18:32:43', 'A1'), ('2026-10-27T19:23:11', 'A2'), ('2026-10-27T23:33:37', 'A3'))]
    _c1, _c2, _c3 = '2026-10-27T18:35:17+00:00', '2026-10-27T19:27:41+00:00', '2026-10-27T23:35:00+00:00'
    _ll = lambda tx, c, m, gd=_frz: {'texto': tx, 'guild': gd, 'cuando': c, 'msg_id': m}   # noqa: E731

    def _ch(llaves, guardados=None, anuncios=None, cargadas=()):
        gs = agrupar([dict(h) for h in llaves])
        out = choques_de_titulo(gs, guardados or {}, _ia if anuncios is None else anuncios, list(cargadas))
        return gs, {n for _a, n, _s, _f, _p in out}

    _tres = [_ll(_i1, _c1, 'L1'), _ll(_i2, _c2, 'L2'), _ll(_i3, _c3, 'L3')]
    _gs3, _n3 = _ch(_tres)
    _g_l1 = next((g for g in _gs3 if g['llaves'][0]['msg_id'] == 'L1'), {})
    _irl_n = '- IRLANDA FREESTYLE -'
    _gs_p, _n_p = _ch([_ll(_p1, _c1, 'P1'), _ll(_p2, '2026-10-27T19:30:00+00:00', 'P2')])
    _gs_r, _n_r = _ch([_ll(_i1, _c1, 'R1'), _ll(_i1, '2026-10-27T18:50:00+00:00', 'R2')])
    _gs_c, _n_c = _ch(_tres[:2] + [_ll(_fin, _c3, 'F1')])
    _ddf = '1469009547971526659'

    def _clasif(n, c, f, camp):
        return ('# 🔴👑 | CLASIFICATORIA DE RED BULL #%d | 👑🔴\n━━━━━━━━━━\n⚔️ **EL CAMINO HACIA LA GLORIA COMIENZA AQUÍ** ⚔️\n'
                '━━━━━━━━━━\n🌃 ⌞**CUARTOS DE FINAL**⌝🌃\n%s\n🏯 ⌞**FINAL**⌝🏯\n%s\n\n🏆 CAMPEÓN: %s' % (n, c, f, camp))
    _d1 = _clasif(1, '⚡ ⌞Ana⌝  🆚  ⌞Bea⌝\n⚡ ⌞Cid⌝  🆚  ⌞Dan⌝', '🔥 ⌞Ana⌝  🆚  ⌞Cid⌝', 'Ana')
    _d2 = _clasif(2, '⚡ ⌞Eva⌝  🆚  ⌞Fer⌝\n⚡ ⌞Gus⌝  🆚  ⌞Hal⌝', '🔥 ⌞Eva⌝  🆚  ⌞Gus⌝', 'Eva')
    _gs_d, _n_d = _ch([_ll(_d1, '2026-11-14T21:22:59+00:00', 'D1', _ddf), _ll(_d2, '2026-11-14T22:02:34+00:00', 'D2', _ddf)],
                      anuncios=[])
    casos = [
        ('las tres son tres grupos (si no, el caso no prueba nada)', len(_gs3) == 3),
        ('tres anuncios, tres eventos: el primero se queda con el título y los otros llevan la hora de su anuncio',
         _n3 == {_irl_n + ' 3:23 PM', _irl_n + ' 7:33 PM'}
         and (_g_l1.get('_choque_queda') or {}).get('anuncio') == 'A1' and not _g_l1.get('_choque')),
        ('sin anuncios, cada una con su final y otros finalistas: también tres, con la hora de su llave',
         _ch(_tres, anuncios=[])[1] == {_irl_n + ' 3:27 PM', _irl_n + ' 7:35 PM'}),
        ('un nombre ya guardado no se toca: si la de las 3:23 ya tiene el título, cambia la otra',
         _ch(_tres, {'L2': {'nombre': _irl_n}})[1] == {_irl_n + ' 2:32 PM', _irl_n + ' 7:33 PM'}
         and _ch(_tres, {'L1': {'nombre': _irl_n}, 'L2': {'nombre': _irl_n + ' 3:23 PM'},
                         'L3': {'nombre': _irl_n + ' 7:33 PM'}})[1] == set()),
        ('una llave en dos mensajes —las rondas en uno, la final en otro— no se parte: ni con su anuncio, ni sin '
         'ninguno, ni con otro anuncio igual más cerca de la segunda',
         len(_gs_p) == 2 and _n_p == set()
         and _ch([_ll(_p1, _c1, 'P1'), _ll(_p2, '2026-10-27T19:30:00+00:00', 'P2')], anuncios=[])[1] == set()
         and _ch([_ll(_p1, _c1, 'P1'), _ll(_p2, '2026-10-27T19:30:00+00:00', 'P2')], anuncios=_ia[:2])[1] == set()),
        ('una reposteada tampoco, ni la misma final en dos grupos', len(_gs_r) == 1 and _n_r == set()
         and not dos_eventos({'llaves': [{'texto': _i1}]}, {'llaves': [{'texto': _i1}]}, _irl_n, [])[0]),
        ('un pedazo suelto (`_chico`, una final sola) no se renombra',
         _n_c == {_irl_n + ' 3:23 PM'} and not any(g.get('_choque') for g in _gs_c if g['llaves'][0].get('_chico'))),
        ('sin anuncio, el renglón de arriba que nombra la ronda y el evento: «CLASIFICATORIA DE RED BULL 2» (DDF)',
         len(_gs_d) == 2 and _n_d == {'CLASIFICATORIA DE RED BULL 2'}),
        ('ese renglón no es «OCTAVOS DE FINAL» ni `[ OCTAVOS ]`, y el título no cambia',
         renglon_de_ronda('# OCTAVOS DE FINAL\n⌞Ana⌝ 🆚 ⌞Bea⌝') is None
         and renglon_de_ronda('`[ OCTAVOS ]`\n⌞Ana⌝ 🆚 ⌞Bea⌝') is None
         and titulo(_d2) == 'EL CAMINO HACIA LA GLORIA COMIENZA AQUÍ'),
        ('un guion no es lo que el renglón agrega: «- IRLANDA FREESTYLE - 3:23 PM» y no «… - - -»',
         nombre_propio({'llaves': [{'texto': _i1}]}, _irl_n, {'cuando': '2026-10-27T19:23:11'}) == _irl_n + ' 3:23 PM'),
        # 🔴 y la que ya está cargada con el título se queda con él aunque no sea la primera (19/11/2026): ver
        # `nombre_de_la_cargada()`, que la devolvería a su nombre
        ('la que ya está cargada con el título —su mensaje en los links del evento— se queda con él, aunque no sea '
         'la primera: cambian las otras dos',
         _ch(_tres, cargadas=[{'n': 533, 'nombre': _irl_n, 'sv': 'FRZ', 'fecha': '27/10',
                               'links': ['https://discord.com/channels/%s/838595860275003402/L2' % _frz]}])[1]
         == {_irl_n + ' 2:32 PM', _irl_n + ' 7:33 PM'}),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 #651 (DDF, 15/11/2026, auditoría de los lectores del 19/11): se cargó «(sin titulo)» por un afiche sin hora que
    # empataba con RED BULL INTERNACIONAL, y el 18/11 el ciclo le guardó ese nombre a la llave ya cargada. Ver
    # `anuncio_de_llave()` y `nombre_de_la_cargada()`
    print('\n  la llave ya cargada no cambia de nombre (#651, DDF)')
    _m651 = '1571643167667916952'
    _g651 = {'llaves': [{'guild': _ddf, 'canal_id': '1571614058874933278', 'msg_id': _m651,
                         'cuando': '2026-11-15T21:48:50.890000+00:00'}]}
    _rb = {'servidor': 'DDF', 'nombre': 'RED BULL INTERNACIONAL', 'msg_id': '1571575774190772337',
           'cuando': '2026-11-15T17:21:03', 'horario': '18:00🇨🇱', 'fecha': '', 'autor_h': '510af39b195956df'}
    _321 = {'servidor': 'DDF', 'nombre': '321 BATALA', 'msg_id': '1571615314238771422', 'cuando': '2026-11-15T19:58:10',
            'horario': '', 'fecha': 'DOMINGO 15 DE NOVIEMBRE', 'autor_h': '510af39b195956df', 'de_imagen': True}
    _c651 = {'n': 651, 'nombre': SIN_TITULO, 'sv': 'DDF', 'fecha': '15/11',
             'links': ['https://discord.com/channels/%s/1571614058874933278/%s' % (_ddf, _m651)]}
    _bien = {_m651: {'nombre': SIN_TITULO, 'anuncio': _rb['msg_id'], 'sv': 'DDF', 'autor_h': _rb['autor_h']}}
    # lo que ya estaba guardado (4d4e6221e), y lo que el camino de la sin título iba a guardar (`inferido` es el anuncio)
    _ya651 = {'nombre': 'RED BULL INTERNACIONAL', 'anuncio': _rb['msg_id'], 'sv': 'DDF', 'autor_h': _rb['autor_h']}
    _nn1, _nn2 = {}, {_m651: dict(_ya651)}
    _r1 = nombre_de_la_cargada(_g651, 'RED BULL INTERNACIONAL', dict(_ya651), 'DDF', '15/11', _nn1, [_c651])
    _r2 = nombre_de_la_cargada(_g651, 'RED BULL INTERNACIONAL', _rb, 'DDF', '15/11', _nn2, [_c651])
    _c470 = {'n': 470, 'nombre': 'Inserte Nombre de la Compe', 'sv': 'FFA', 'fecha': '14/10',
             'links': ['https://discord.com/channels/1468472442925092958/1487207377601040516/1559799289608151111']}
    # 🖼️ los tres afiches sin hora que SÍ nombraron su llave en la T1, con el anuncios.json del commit en que apareció
    # cada uno (revisión del frente, 20/11/2026): en los tres era el único candidato. Y uno de otra cuenta que comparte
    # la ventana con el de RED BULL INTERNACIONAL (FFA 05/10 y 15/10, DDF 24/10 en la historia): ahí son dos, ninguno
    _lkr8 = '1558611504046153750'
    _afi = [('Freestyle Master Series ZZZ (#562, LKR, 02/11)', _lkr8, '2026-11-02T22:03:45+00:00',
             {'servidor': 'LKR', 'nombre': 'Freestyle Master Series ZZZ', 'msg_id': '1566872940094554203',
              'cuando': '2026-11-02T17:53:40', 'horario': '17:30HRS', 'fecha': '', 'autor_h': '80e0eb5c03ff9aaf',
              'de_imagen': True}),
            ('TORNEOS (#620, LKR, 05/11)', _lkr8, '2026-11-06T03:25:32+00:00',
             {'servidor': 'LKR', 'nombre': 'TORNEOS', 'msg_id': '1568111536562503742', 'cuando': '2026-11-06T03:55:24',
              'horario': '2:20:16', 'fecha': '', 'autor_h': 'c8d55d8b39f1b761', 'de_imagen': True}),
            ('LOS QUE MANDAN 95 (FFA, 15/10)', '1468472442925092958', '2026-10-15T03:18:52+00:00',
             {'servidor': 'FFA', 'nombre': 'LOS QUE MANDAN 95', 'msg_id': '1560102246736470056',
              'cuando': '2026-10-15T01:29:20', 'horario': '', 'fecha': '11/11', 'autor_h': '797ecd0ceee716c6',
              'de_imagen': True})]
    _nom_afi = [(q, (anuncio_de_llave({'llaves': [{'guild': gd, 'cuando': c}]}, [a])[0] or {}).get('nombre'), a['nombre'])
                for q, gd, c, a in _afi]
    casos = [
        ('un afiche sin hora no es candidato si su misma cuenta anunció otro con hora: entre RED BULL INTERNACIONAL '
         '(«18:00🇨🇱») y el afiche «321 BATALA», que sólo dice el día, la llave es del primero',
         (anuncio_de_llave(_g651, [_rb, _321])[0] or {}).get('msg_id') == _rb['msg_id']),
        ('un anuncio de TEXTO sin horario sí sigue entrando, por cuándo se publicó: con los dos, ninguno',
         anuncio_de_llave(_g651, [_rb, dict(_321, de_imagen=False)])[0] is None),
        ('pero el afiche sin hora que es el único sí nombra su llave: %s' % ', '.join(q for q, _n, _e in _nom_afi),
         all(n == e for _q, n, e in _nom_afi)),
        ('y el de OTRA cuenta en la misma ventana sigue frenando la adivinanza: son dos, ninguno',
         anuncio_de_llave(_g651, [_rb, dict(_321, autor_h='otra')])[0] is None),
        ('en `main()`: el grupo del #651 con lo guardado como RED BULL INTERNACIONAL vuelve a «(sin titulo)», con el '
         'anuncio guardado, y uno sin nombre nuevo ni guardado no se toca',
         conservar_nombre_cargado(_g651, 'RED BULL INTERNACIONAL', dict(_ya651), 'a esa hora', '15/11', True,
                                  {_m651: dict(_ya651)}, [_c651])[0] == SIN_TITULO
         # (y la primera vez, sin nada guardado: el camino de la sin título le acaba de dejar el nombre del anuncio)
         and conservar_nombre_cargado(_g651, 'RED BULL INTERNACIONAL', _rb, '', '15/11', False, {_m651: dict(_ya651)},
                                      [_c651])[0] == SIN_TITULO
         and conservar_nombre_cargado(_g651, 'RED BULL INTERNACIONAL', None, '', '15/11', False, {}, [_c651])
         == ('RED BULL INTERNACIONAL', None, '')),
        # 🥊 22/12/2026: el primer cruce no es el nombre del evento, y la que se cargó así lo conserva
        ('«BATALLA 1», «Crisz vsMi lidel» y «Darnbless 🇨🇴vVSEfimero 🇨🇱» no son un título; «BATALLA DE LOS GALLOS 1» y «vsauce cup» sí',
         titulo(E.traducir('BATALLA 1\nAna\nVS\nBeto\n# SEMIFINALES\n[Ana] vs [Luz]')) is None
         and titulo(E.traducir('Crisz vsMi lidel\nAna vs Beto\nSemifinales\nAna vs Luz')) is None
         and titulo(E.traducir('Darnbless 🇨🇴vVSEfimero 🇨🇱\nAna vs Beto\n⚔️ SEMIFINALES\nAna vs Luz')) is None
         and titulo(E.traducir('BATALLA DE LOS GALLOS 1\n# CUARTOS\n[Ana] vs [Beto]')) == 'BATALLA DE LOS GALLOS 1'
         and titulo(E.traducir('vsauce cup\n# CUARTOS\n[Ana] vs [Beto]')) == 'vsauce cup'),
        ('y la que ya se cargó como «BATALLA 1» (#814) no vuelve como otro evento: conserva su nombre; la que no se cargó, no',
         conservar_nombre_cargado(_g651, SIN_TITULO, None, '', '15/11', False, {}, [dict(_c651, nombre='BATALLA 1')])[0] == 'BATALLA 1'
         and conservar_nombre_cargado(_g651, SIN_TITULO, None, '', '15/11', False, {}, [])[0] == SIN_TITULO),
        ('la llave cargada como «(sin titulo)» sigue «(sin titulo)», con el anuncio guardado: lo que ya estaba '
         'guardado con otro nombre y lo que se iba a guardar',
         bool(_r1) and _r1[0] == SIN_TITULO and _nn1 == _bien and bool(_r2) and _r2[0] == SIN_TITULO
         and _nn2 == _bien and '#651' in _r1[2]),
        ('la misma forma no es otro nombre (#470, «__ Inserte Nombre de la Compe __»), y una llave que no está en los '
         'links del evento no se toca',
         nombre_de_la_cargada({'llaves': [{'msg_id': '1559799289608151111'}]}, '__ Inserte Nombre de la Compe __', None,
                              'FFA', '14/10', {}, [_c470]) is None
         and nombre_de_la_cargada({'llaves': [{'msg_id': '1'}]}, 'RED BULL INTERNACIONAL', None, 'DDF', '15/11', {},
                                  [_c651]) is None),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 DOS LLAVES «(SIN TITULO)» DEL MISMO SERVIDOR Y DÍA (LKR, 10/11/2026: cinco en el #601, recortadas). La de
    # Adriagner (6:46 PM) es la del #601 cargado; la de Erian campeón (12:04 PM) se perdió el 17/11, y las tres
    # incompletas compartían una pregunta que con «No cuenta» borraba el #601. Ver `choques_sin_titulo()`
    print('\n  dos llaves sin título del mismo servidor y día')
    import decidir as DEC
    _lkr = '1558611504046153750'
    _erian = ('# CUARTOS #\n- Black live 🇨🇴 VS Mathias 🇻🇪\n- Okam🇨🇷 VS Last🇺🇾\n- Erian 🇨🇳 VS Adriagner🇳🇮\n'
              '- Martinez 🇺🇾  VS  Fin 🇦🇷\n# SEMIFINAL #\n- Mathias 🇻🇪  VS Last 🇺🇾\n- Erian 🇨🇳  VS Martinez 🇺🇾\n'
              '# FINAL #\n- Mathias 🇻🇪  VS Erian 🇨🇳\n\nCAMPEÓN: Erian 🇨🇳\nSUBCAMPEÓN: Mathias 🇻🇪\n@everyone')
    _adri = ('# CUARTOS\n- LAST VS ADRIAGNER\n- MC DL VS MARTINEZ\n- CÁLIZ VS LIZENINN\n- MONET VS MINIBOY\n'
             '# SEMIFINAL\n- ADRIAGNER VS MARTINEZ\n- CALIZ VS MINIBOY\n# FINAL\n- ADRIAGNER VS CALIZ\n@everyone')
    _sweet = ('# CUARTOS\n- 🇪🇸SKONE VS SWEET PAIN 🇪🇸\n- 🇨🇴FAT N VS LOBO E.🇲🇽\n- 🇦🇷RIFE VS MECHA🇦🇷\n'
              '- 🇵🇪NEKROOS VS TEOREMA🇨🇱\n# SEMIFINAL\n- 🇪🇸SWEET P. VS LOBO E.🇲🇽\n- 🇦🇷RIFE VS TEOREMA🇨🇱\n'
              '# FINAL\n- 🇪🇸SWEET P. VS RIFE🇦🇷\n@everyone')
    _ms_e, _ms_a, _ms_s = '1569759753209647135', '1569860821947777190', '1569906887166529648'
    _c601 = {'n': 601, 'nombre': SIN_TITULO, 'sv': 'LKR', 'fecha': '10/11',
             'links': ['https://discord.com/channels/%s/1560645507095728278/%s' % (_lkr, _ms_a)],
             'rondas': [{'r': 'Cuartos', 'b': [[['Adriagner', 'LAST'], 'Adriagner'], [['MaYeuTyK', 'Mc dl'], 'MaYeuTyK'],
                                               [['Calíz', 'Mito'], 'Calíz'], [['Miniboy', 'Monet'], 'Miniboy']]},
                        {'r': 'Semifinales', 'b': [[['Adriagner', 'MaYeuTyK'], 'Adriagner'],
                                                   [['Calíz', 'Miniboy'], 'Calíz']]},
                        {'r': 'Final', 'b': [[['Adriagner', 'Calíz'], 'Adriagner']]}]}
    _lk_e = {'texto': _erian, 'guild': _lkr, 'cuando': '2026-11-10T17:04:49+00:00', 'msg_id': _ms_e}
    _lk_a = {'texto': _adri, 'guild': _lkr, 'cuando': '2026-11-10T23:46:26+00:00', 'msg_id': _ms_a}
    _lk_s = {'texto': _sweet, 'guild': _lkr, 'cuando': '2026-11-11T02:49:29+00:00', 'msg_id': _ms_s}

    def _st(llaves, cargadas=(), guardados=None):
        gs = agrupar([dict(h) for h in llaves])
        out = choques_sin_titulo(gs, guardados or {}, list(cargadas))
        return gs, {g['llaves'][0]['msg_id']: (g.get('_sin_titulo') or {}).get('nombre', SIN_TITULO) for g in gs}, out

    _gs5, _n5, _o5 = _st([_lk_e, _lk_a, _lk_s], [_c601])
    # la reposteada de la de Adriagner con otro mensaje (la original se borró): es el #601, aunque su link no esté
    _rep = dict(_lk_a, msg_id='999', cuando='2026-11-11T00:10:00+00:00')
    # la de Adriagner en dos mensajes: los cuartos en uno, las semis y la final en otro (su gente está en el primero)
    _a1 = dict(_lk_a, texto=_adri.split('# SEMIFINAL')[0], msg_id='A1')
    _a2 = dict(_lk_a, texto='# SEMIFINAL' + _adri.split('# SEMIFINAL')[1], msg_id='A2', cuando='2026-11-11T00:30:00+00:00')
    _vid = {'guild': _lkr, 'cuando': '2026-11-10T19:00:00+00:00', 'msg_id': 'V1', 'texto': '',
            'vidas': {'batallas': [], 'terminada': True}}
    casos = [
        ('las tres son tres grupos (si no, el caso no prueba nada)', len(_gs5) == 3),
        ('la del #601 cargado se queda con «(sin titulo)», aunque se publicó después que la de Erian',
         _n5[_ms_a] == SIN_TITULO),
        ('las otras dos llevan su nombre, con la hora ET de su llave: tres identidades y no una',
         _n5[_ms_e] == SIN_TITULO + ' 12:04 PM' and _n5[_ms_s] == SIN_TITULO + ' 9:49 PM' and len(set(_n5.values())) == 3),
        ('y «No cuenta» en la pregunta de la de SWEET P ya no es el #601: otra clave, que no se confunde normalizada',
         E.norm(_n5[_ms_s]) != E.norm(SIN_TITULO)
         and DEC.entrada_evento({'%s · LKR · 10/11' % _n5[_ms_s]: {'decision': 'no cuenta'}}, '%s · LKR · 10/11'
                                % SIN_TITULO, (SIN_TITULO, 'LKR', '10/11')) == (None, None)),
        ('la de Erian sola, con la de Adriagner ya fuera de la lectura: es otra que el #601, y no lo pisa',
         _st([_lk_e], [_c601])[1] == {_ms_e: SIN_TITULO + ' 12:04 PM'}),
        ('la reposteada sola es el #601 (la misma final), y sin evento cargado la primera del día se queda',
         _st([_rep], [_c601])[1] == {'999': SIN_TITULO}
         and _st([_lk_e, _lk_s])[1] == {_ms_e: SIN_TITULO, _ms_s: SIN_TITULO + ' 9:49 PM'}),
        ('una llave en dos mensajes no se parte, y una sola sin evento cargado no cambia',
         set(_st([_a1, _a2], [_c601])[1].values()) == {SIN_TITULO} and _st([_lk_s])[2] == []),
        ('ni un nombre ya guardado, ni un 5 vidas',
         _st([_lk_e, _lk_a], [_c601], {_ms_e: {'nombre': 'OTRO'}})[1][_ms_e] == SIN_TITULO
         and not any(g.get('_sin_titulo') for g in _st([_vid, _lk_a], [_c601])[0])),
    ]
    # 🔴 LA REPOSTEADA DEL #602 (DDS, 10/10, DUO STYLE 2 VS 2 EDICION 4), recortada: la llave escribe los equipos «ABRAHAM
    # Y CHOP» y el evento cargado los tiene resueltos, «AbrahamH, Chop». Comparando lados enteros daba parecido 0,00 y
    # «otra final»: salía «(sin titulo) 2:29 PM», un evento nuevo con las 18 personas del #602 (revisión del frente,
    # 20/11/2026). Ver `_gente_lado()`
    _dds = '1443770831598649528'
    _t602 = ('# ‼️ DUO STYLE 2 VS 2 EDICION 4 🔥🎶\n# 🧨 •••OCTAVOS••• 🧨\n[ABRAHAM Y CHOP] VS [CRIZJ Y PIPA]\n'
             '[TOBALSILLO Y MARK] VS [DOMINICK Y SAMGAMING]\n[RAIBLES Y V1UDON] VS [CRIZJ(REMPLAZO) Y NEXUS]\n'
             '[CHASE Y MCO] VS [MANU Y ALEJOZZ]\n[DIOS Y ICON] VS [WALKOVER]\n[SOL Y SADIK] VS [WALKOVER]\n'
             '# 🪓 ••• CUARTOS ••• ⛏️\n[ABRAHAM Y CHOP] VS [MARK Y TOBALSILLO]\n[CHASE Y MCO ] VS [DIOS Y ICON]\n'
             '[SOL Y SADIK] VS [RAIBLES Y V1UDON]\n# 🔱 ••• SEMIFINALES ••• 🔱\n[ABRAHAM Y CHOP] VS [RAIBLES Y V1UDON]\n'
             '[CHASE Y MCO] VS [SOL Y SADIK]\n# 👑 ••• FINAL ••• 👑\n[ABRAHAM Y CHOP] VS [SOL Y SADIK]')
    _c602 = {'n': 602, 'nombre': SIN_TITULO, 'sv': 'DDS', 'fecha': '10/10',
             'links': ['https://discord.com/channels/%s/1558236459247468608/1558531979949899898' % _dds],
             'tabla': [['SOL', 'Campeón', 5000], ['Sadik', 'Campeón', 5000]],
             'rondas': [{'r': 'Octavos', 'b': [[['AbrahamH, Chop', 'CrisZJ, PIPA'], 'AbrahamH, Chop'],
                                               [['TOBALSILLO, Mark98', 'Dominick, SAMGAMING'], 'TOBALSILLO, Mark98'],
                                               [['RAIBLES, V1UDON', 'CrisZJ, NXUZ'], 'RAIBLES, V1UDON'],
                                               [['Chase, MCO', 'MANU, alejozz'], 'Chase, MCO'], [['Dios, ICON']],
                                               [['SOL, Sadik']]]},
                        {'r': 'Cuartos', 'b': [[['AbrahamH, Chop', 'Mark98, TOBALSILLO'], 'AbrahamH, Chop'],
                                               [['Chase, MCO', 'Dios, ICON'], 'Chase, MCO'],
                                               [['SOL, Sadik', 'RAIBLES, V1UDON'], 'SOL, Sadik']]},
                        {'r': 'Semifinales', 'b': [[['AbrahamH, Chop', 'RAIBLES, V1UDON'], 'AbrahamH, Chop'],
                                                   [['SOL, Sadik', 'Chase, MCO'], 'SOL, Sadik']]},
                        {'r': 'Final', 'b': [[['SOL, Sadik', 'AbrahamH, Chop'], 'SOL, Sadik']]}]}
    _r602 = {'texto': _t602, 'guild': _dds, 'cuando': '2026-10-10T18:29:40+00:00', 'msg_id': '999000000000000001'}
    # la llave del link con los nombres que el evento cargado tiene de OTRA forma (como si los hubiera resuelto una regla
    # de servidor que el ranking no conoce): sólo el link dice que es la suya
    _c601x = dict(_c601, rondas=[{'r': 'Final', 'b': [[['Uno', 'Dos'], 'Uno']]},
                                 {'r': 'Cuartos', 'b': [[['Tres', 'Cuatro'], 'Tres'], [['Cinco', 'Seis'], 'Cinco']]}])
    # ⚠️ las piezas de `dos_sin_titulo()`, cada una sola (con dos grupos de `agrupar()` no se puede: agrupar ya junta lo
    # que se parece). `a`/`b` son (gente, {final})
    _fA, _fB = frozenset({'ana', 'bea'}), frozenset({'ana', 'cid'})
    _ab8 = set('abcdefgh')
    casos += [
        ('la reposteada del #602 (DDS, 10/10) sola, con otro mensaje: los equipos con «Y» son la misma gente que el '
         'evento cargado, y sigue siendo el #602', _st([_r602], [_c602])[1] == {_r602['msg_id']: SIN_TITULO}),
        ('… persona por persona: «ABRAHAM Y CHOP» son dos, y «CRIZJ(REMPLAZO)» es CrisZJ',
         {'chop', 'abraham'} <= _gente_lado('ABRAHAM Y CHOP', _clave_rapero())
         and len(_gente_lado('ABRAHAM Y CHOP', _clave_rapero())) == 2
         and _gente_lado('WALKOVER', _clave_rapero()) == set()
         and _gente_lado('CRIZJ(REMPLAZO) Y NEXUS', _clave_rapero()) == _gente_lado('CRIZJ Y NEXUS', _clave_rapero())),
        ('la llave cuyo mensaje es el del #601 se queda con «(sin titulo)» aunque sus nombres no se parezcan a los ya '
         'resueltos: lo decide el link', _st([_lk_a], [_c601x])[1] == {_ms_a: SIN_TITULO}),
        ('la gente parecida (IGUAL) es la misma llave, aunque traiga otra final',
         dos_sin_titulo((set('abcdefgy'), {_fA}), (set('abcdefgz'), {_fB}))[0] is False),
        ('y la que está toda en la otra (una final corregida, en otro mensaje con menos rondas), también',
         dos_sin_titulo((set('abcd'), {_fA}), (_ab8, {_fB}))[0] is False
         and dos_sin_titulo((set('abcd') | {'x', 'y'}, {_fA}), (_ab8, {_fB}))[0] is True),
        ('la misma final escrita con otra gente de su equipo («ABRAHAM» y «AbrahamH») es la misma final',
         dos_sin_titulo((set('mnop'), {frozenset({'abraham', 'chop', 'sol', 'sadik'})}),
                        (set('qrst'), {frozenset({'abrahamh', 'chop', 'sol', 'sadik'})}))[0] is False),
        ('una abandonada en semis (sin final) con otra gente, contra el evento cargado con campeón: es otra llave; '
         'contra uno sin campeón, o un pedazo con un reemplazo, no',
         dos_sin_titulo((set('wxyz'), set()), (_ab8, {_fB}), completo=True)[0] is True
         and dos_sin_titulo((set('wxyz'), set()), (_ab8, {_fB}))[0] is False
         and dos_sin_titulo((set('abcz') | {'q'}, set()), (_ab8, {_fB}), completo=True)[0] is False),
        ('… y en `choques_sin_titulo()`: las semis de SWEET P sin su final, el mismo día que el #601 completo, llevan su '
         'nombre', _st([dict(_lk_s, texto=_sweet.split('# FINAL')[0])], [dict(_c601, tabla=[['Adriagner', 'Campeón']])])[1]
         == {_ms_s: SIN_TITULO + ' 9:49 PM'}),
    ]
    # 🃏 y la renombrada no tiene anuncio: si la publicó una cuenta nueva, se retiene como cualquier sin título («no trae
    # título»), no con «por la hora es «(sin titulo) 9:49 PM», pero no sé quién publicó ese anuncio»
    _gb = {'llaves': [dict(_lk_s, autor='nueva', autor_id='1', autor_h='h-nueva')]}
    _mb = llave_de_broma(_gb, set(), [], SIN_TITULO + ' 9:49 PM', 'LKR', '10/11',
                         inferido={'nombre': SIN_TITULO + ' 9:49 PM', 'anuncio': '', 'sv': 'LKR', 'autor_h': ''},
                         por_hora='ninguna', roles={})
    # 🔗 la pregunta de la retenida lleva el link de SU grupo, no el último de la clave: con la de broma y la del #601 en
    # la misma clave, el de la clave era el del #601 y `borraria_otra()` no frenaba su «No cuenta»
    _ldk = {('(sin titulo)', 'LKR', '10/11'): _c601['links'][0]}
    casos.append(('la retenida lleva el link de su llave aunque la clave tenga el de otra (la del #601)',
                  pregunta_retenida('de broma', ('(sin titulo)', 'LKR', '10/11'), _ldk, 'https://x/1/2/3')
                  == 'de broma. NO se sumó nada. · https://x/1/2/3'
                  and pregunta_retenida('de broma', ('(sin titulo)', 'LKR', '10/11'), _ldk).endswith(_ms_a)))
    casos.append(('la renombrada de una cuenta nueva se retiene «no trae título», como cualquier sin título  (%s)'
                  % (_mb or '')[:60], bool(_mb) and 'no trae título (' in _mb and 'anuncio lo publicó' not in _mb
                  and 'no sé quién' not in _mb))
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # ❤️ LOS 5 VIDAS DE #VEREDICTOS, con la SNAKE ARENA VOL. 2 de verdad —la
    # del contrato con la página (`bot/llaves_casos.json`)—
    print('\n  los 5 vidas de #veredictos')
    import decidir as DEC
    with io.open(os.path.join(SCR, 'llaves_casos.json'), encoding='utf-8') as f:
        _filas = (json.load(f).get('veredictos') or [{}])[0].get('filas') or []
    _ev = (E.veredictos(_filas) or [None])[0]
    _t0 = int(datetime.datetime(2026, 9, 27, 21, 38, tzinfo=datetime.timezone.utc).timestamp() * 1000)
    _hv = {'guild': '492346406976356374', 'vidas': _ev}
    _ann = [{'servidor': 'SR', 'nombre': 'SNAKE ARENA VOL. 2', 'horario': '<t:1790542800:F>'},
            {'servidor': 'SR', 'nombre': 'SNAKE INSIGNIA', 'horario': '<t:1790564400:F>'},
            {'servidor': 'FFA', 'nombre': 'OTRO', 'horario': '<t:1790542800:F>'}]
    _ult = '5 vidas, batalla 24'
    _det = DEC.detalle_batalla('SNAKE ARENA VOL. 2', 'SR', '27/09', _ult, ['DELUXE 🇦🇷', 'JIMMY 🇵🇪'])
    _antes = DEC._decisiones
    try:
        DEC._decisiones = lambda: {}
        f1, d1, s1 = filas_vidas(_hv, 'SNAKE ARENA VOL. 2', 'SR', '27/09') if _ev else ([], [], {})
        DEC._decisiones = lambda: {'batallas': {DEC.clave_batalla(_det): {'ganador': 'DELUXE 🇦🇷'}}}
        f2, d2, _s2 = filas_vidas(_hv, 'SNAKE ARENA VOL. 2', 'SR', '27/09') if _ev else ([], [], {})
    finally:
        DEC._decisiones = _antes
    casos = [
        ('el 5 vidas lleva el nombre de su anuncio, el de SU servidor y a SU hora',
         _ev is not None and abs(E._ms(_ev['batallas'][0][3]) - _t0) < 60000
         and nombre_vidas(_hv, _ann) == 'SNAKE ARENA VOL. 2'),
        ('sin anuncio, «5 VIDAS» y la hora ET: dos del mismo día no son uno',
         nombre_vidas(_hv, []) == '5 VIDAS 17:38'),
        ('la bandera va después del nombre, como en el resto de la Liga',
         _bandera_al_final('🇦🇷 DELUXE') == 'DELUXE 🇦🇷'
         and _bandera_al_final('DELUXE 🇦🇷') == 'DELUXE 🇦🇷'),
        ('la batalla pareja en el texto se pregunta, con su número',
         len(f1) == 22 and len(d1) == 1 and d1[0][1] == _ult and d1[0][4] == ['DELUXE 🇦🇷', 'JIMMY 🇵🇪']),
        ('la réplica empatada no se pregunta: la decide la de después',
         any('réplica' in k for k in s1)),
        ('con la respuesta de ✅ Decidir entra EN SU LUGAR, y son las 23 de la carga a mano',
         len(f2) == 23 and not d2 and f2[-1]['ganador'] == 'DELUXE 🇦🇷'
         and f2[-1]['notas'] == 'batalla 24 · ganador: ✅ Decidir'),
        ('cada fila lleva su número de batalla: dos revanchas no son una copia',
         len({x['notas'].split(' · ')[0] for x in f2}) == 23),
        ('las revanchas se quedan: DELUXE contra FAZER cinco veces',
         sum(1 for x in f2 if {x['ladoA'], x['ladoB']} == {'DELUXE 🇦🇷', 'FAZER 🇦🇷'}) == 5),
        ('y el resumen para confirmar dice el campeón y el orden',
         resumen_vidas(f2, 5).startswith('23 batallas · 5 raperos | Campeón: DELUXE 🇦🇷 | 2.º ')
         if f2 else False),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # ❤️ UN 5 VIDAS SIN TERMINAR NO TIENE PODIO (punto 34 de la auditoría de los lectores, 19/11/2026): los dos de LKR, que
    # no suma, con las batallas de #veredictos («G>P» ganó G; «A~B» sin ganador) y la tabla que se guardó
    print('\n  ❤️ un 5 vidas sin terminar, sin podio')

    def _vds(s):
        """`(a, b, ganador)` de cada batalla."""
        return [tuple(x.split('>')) + (x.split('>')[0],) if '>' in x else tuple(x.split('~')) + ('',)
                for x in s.split()]

    def _reg_v(bs, tabla, fecha='18/11'):
        return {'n': 1, 'nombre': '5 VIDAS 21:12', 'sv': 'LKR', 'fecha': fecha, 'ns': 1,
                'tabla': [[q, p, 0] for q, p in tabla],
                'rondas': [{'r': '5 vidas', 'b': [[[a, b], g, 'batalla %d' % i] for i, (a, b, g) in enumerate(bs, 1)]}]}
    # LKR 18/11 (msg 1572796666162057348): 13 batallas, 6 raperos, nadie perdió más de 3 vidas, y Hedorah salía campeón
    _b18 = _vds('Calíz>Liam Player>Calíz Mathhias>Player Hedorah>Mathhias Hedorah>Liam Hedorah>Calíz Hedorah>Player '
                'Hedorah>Mathhias Hedorah>LAST Calíz>Hedorah Calíz>Player Calíz>LAST Hedorah>Calíz')
    _r18 = _reg_v(_b18, [('Hedorah', 'Campeón'), ('LAST', 'Subcampeón'), ('Liam', 'Subcampeón'),
                         ('Mathhias', 'Subcampeón'), ('Calíz', 'Cuartos'), ('Player', 'Cuartos')])
    _v18, _i18 = vidas_sin_terminar(_r18)
    # LKR 13/11 (msg 1570949682635481330): 22 batallas con ganador y la 23, TOKIO vs PLAYER, sin un voto en texto. Sólo
    # Rbk (el SNX de #veredictos) y Calíz se quedaron sin vidas; Lastima y Shadow salían «Campeón» con una derrota
    _b13 = _vds('Player>Shadow Player>Rbk Player>Calíz Player>LAST Player>Tokio Player>Rbk Calíz>Player Calíz>LAST '
                'Tokio>Calíz Tokio>Rbk Tokio>Rbk LAST>Tokio Calíz>LAST Rbk>Calíz Rbk>Player Tokio>Rbk Tokio>Lastima '
                'Tokio>Calíz Rbk>Tokio LAST>Rbk LAST>Calíz Player>LAST')
    _f13 = [{'evento': '5 VIDAS 18:53', 'servidor': 'LKR', 'fecha': '13/11', 'participantes': 7, 'ronda': '5 vidas',
             'ladoA': g, 'ladoB': b if g == a else a, 'ganador': g, 'notas': 'batalla %d · votos 1–0' % i}
            for i, (a, b, g) in enumerate(_b13, 1)]
    _d23 = ('5 VIDAS 18:53', '5 vidas, batalla 23', 'TOKIO vs PLAYER', 'ningún juez votó con texto', ['Tokio', 'Player'])
    _f13d = vidas_con_dudas(_f13, [_d23])
    # y una sin ganador en el medio (la 5) va en su lugar, no al final
    _f13m = vidas_con_dudas(_f13[:4] + _f13[5:], [('5 VIDAS 18:53', '5 vidas, batalla 5', 'PLAYER vs TOKIO', 'x',
                                                    ['Player', 'Tokio'])])
    _t13 = [('Lastima', 'Campeón'), ('Shadow', 'Campeón'), ('Player', 'Tercero'), ('Tokio', 'Cuarto'),
            ('Calíz', 'Cuartos'), ('LAST', 'Cuartos'), ('Rbk', 'Cuartos')]
    _r13 = _reg_v([(f['ladoA'], f['ladoB'], f['ganador']) for f in _f13d], _t13, '13/11')
    _v13, _i13 = vidas_sin_terminar(_r13)
    _v13b, _i13b = vidas_sin_terminar(_reg_v(_b13, _t13, '13/11'))
    # la SNAKE ARENA VOL. 2 (#365) sí terminó: DELUXE, el único en pie
    _rsa = _reg_v([(f['ladoA'], f['ladoB'], f['ganador']) for f in f2], [('DELUXE 🇦🇷', 'Campeón')]) if f2 else None
    _llave = {'n': 2, 'tabla': [['Ana', 'Campeón', 0]], 'rondas': [{'r': 'Final', 'b': [[['Ana', 'Beto'], 'Ana', '']]}]}

    def _pod(r):
        return [t[0] for t in r.get('tabla') or [] if t[1] in ('Campeón', 'Subcampeón')]
    casos = [
        ('LKR 18/11: Hedorah ya no sale campeón, ni LAST, Liam y Mathhias subcampeones: los seis «En pie»',
         not _pod(_v18) and [t[1] for t in _v18['tabla']] == [EN_PIE] * 6 and _v18.get('sin_terminar')
         and _i18 and _i18['en_pie'] == 6 and not _i18['sin_ganador']),
        ('… en el orden del tablero: de menos vidas perdidas a más (Hedorah 1, LAST, Liam y Mathhias 2, Calíz y Player 3)',
         [t[0] for t in _v18['tabla']] == ['Hedorah', 'LAST', 'Liam', 'Mathhias', 'Calíz', 'Player']),
        ('LKR 13/11: la batalla 23, TOKIO vs PLAYER, va al tablero sin ganador y en su lugar; antes se perdía',
         len(_f13d) == 23 and _f13d[-1]['ganador'] == '' and _f13d[-1]['notas'].startswith('batalla 23 · sin ganador')
         and _f13d[:22] == _f13 and len(_f13m) == 22 and _f13m[4]['notas'].startswith('batalla 5 · sin ganador')),
        ('LKR 13/11: ni Lastima ni Shadow son campeones; cinco en pie, y Calíz y Rbk, que cayeron, conservan su lugar',
         not _pod(_v13) and _i13 and _i13['en_pie'] == 5 and _i13['sin_ganador'] == 1
         and [t[:2] for t in _v13['tabla']] == [['Lastima', EN_PIE], ['Shadow', EN_PIE], ['Player', EN_PIE],
                                                ['Tokio', EN_PIE], ['LAST', EN_PIE], ['Calíz', 'Cuartos'],
                                                ['Rbk', 'Cuartos']]),
        ('… y también sin la batalla 23: con cinco en pie no terminó (lo guardado se arregla aunque no se vuelva a leer)',
         _i13b and not _pod(_v13b) and _i13b['en_pie'] == 5),
        ('dos veces da lo mismo (la corrida siguiente no lo vuelve a cambiar)',
         vidas_sin_terminar(_v13)[0] == _v13 and vidas_sin_terminar(_v18)[0] == _v18),
        ('la SNAKE ARENA VOL. 2, que terminó, y una llave común quedan como estaban',
         _rsa is not None and vidas_sin_terminar(_rsa) == (_rsa, None) and vidas_sin_terminar(_llave) == (_llave, None)),
    ]
    # 🔴 (revisión del 20/11/2026) cuatro partes que seguían verdes al deshacerlas, porque en los dos casos de LKR el motor
    # ya daba ese orden. Con la tabla del motor en otro orden: los en pie, por vidas perdidas (y a igual, como venían);
    # los que cayeron, del último en caer al primero (el 13/11, Calíz cayó en la 21 y Rbk en la 16)
    _v18r, _ = vidas_sin_terminar(_reg_v(_b18, [('Player', 'Cuartos'), ('Calíz', 'Cuartos'), ('Mathhias', 'Subcampeón'),
                                                ('Liam', 'Subcampeón'), ('LAST', 'Subcampeón'), ('Hedorah', 'Campeón')]))
    _v13r, _ = vidas_sin_terminar(_reg_v(_b13, [('Rbk', 'Cuartos'), ('Calíz', 'Cuartos'), ('LAST', 'Cuartos'),
                                                ('Tokio', 'Cuarto'), ('Player', 'Tercero'), ('Shadow', 'Campeón'),
                                                ('Lastima', 'Campeón')], '13/11'))
    # 🔴 la batalla sin ganador no saca al campeón (armados, 2 vidas): A queda en pie y B y C cayeron, con una B~C sin
    # ganador en el medio: terminó, con su campeón. Pero si la peleó A y termina con una sola vida perdida, no se sabe:
    # si la perdió, cayó él también
    _rv = lambda bs: {'n': 1, 'nombre': 'VIDAS', 'sv': 'LKR', 'fecha': '13/11', 'ns': 1,  # noqa: E731
                      'tabla': [['A', 'Campeón', 0], ['C', 'Subcampeón', 0], ['B', 'Tercero', 0]],
                      'rondas': [{'r': '2 vidas', 'b': [[[a, b], g, n] for a, b, g, n in bs]}]}
    _sg1 = _rv([('A', 'B', 'A', 'batalla 1'), ('B', 'C', '', 'batalla 2 · sin ganador'), ('A', 'C', 'A', 'batalla 3'),
                ('A', 'B', 'A', 'batalla 4'), ('A', 'C', 'A', 'batalla 5')])
    _sg2 = _rv([('B', 'A', 'B', 'batalla 1'), ('A', 'C', '', 'batalla 2 · sin ganador'), ('A', 'B', 'A', 'batalla 3'),
                ('A', 'C', 'A', 'batalla 4'), ('A', 'B', 'A', 'batalla 5'), ('A', 'C', 'A', 'batalla 6')])
    # ⚠️ la réplica empatada no es una batalla sin ganador (la decide la de después): el 18/11 con una al final
    _r18rep = _reg_v(_b18, [('Hedorah', 'Campeón'), ('LAST', 'Subcampeón'), ('Liam', 'Subcampeón'),
                            ('Mathhias', 'Subcampeón'), ('Calíz', 'Cuartos'), ('Player', 'Cuartos')])
    _r18rep['rondas'][0]['b'].append([['Hedorah', 'LAST'], '', 'batalla 14 · réplica empatada'])
    _, _i18rep = vidas_sin_terminar(_r18rep)
    casos += [
        ('con la tabla del motor al revés, los en pie siguen yendo por vidas perdidas (Hedorah 1; Mathhias, Liam y LAST 2; '
         'Player y Calíz 3)',
         _v18r is not None and [t[0] for t in _v18r['tabla']] == ['Hedorah', 'Mathhias', 'Liam', 'LAST', 'Player', 'Calíz']),
        ('… y los que cayeron, del último al primero: Calíz (cayó en la 21) antes que Rbk (en la 16)',
         _v13r is not None and [t[0] for t in _v13r['tabla']][-2:] == ['Calíz', 'Rbk']),
        ('una batalla sin ganador entre dos que cayeron no saca al campeón: terminó, y la tabla queda',
         vidas_sin_terminar(_sg1) == (_sg1, None)),
        ('… pero si la peleó el que queda en pie con todas menos una perdidas, no terminó: «En pie», sin campeón',
         (vidas_sin_terminar(_sg2)[1] or {}).get('sin_ganador') == 1
         and [t[:2] for t in vidas_sin_terminar(_sg2)[0]['tabla']][0] == ['A', EN_PIE]),
        ('la réplica empatada no cuenta como batalla sin ganador (LKR 18/11 con una al final)',
         _i18rep is not None and _i18rep['sin_ganador'] == 0),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # y `para_ver()` entero, con el 13/11 de verdad tal como lo arma #veredictos —sin lo ya guardado—: la página no
    # recibe un «Campeón», recibe la batalla 23 y el evento marcado
    import tempfile as _tf
    # («A,B:G»: los dos lados como los escribió el canal y el que ganó; la 23 sin ganador)
    _crudo = ('SHADOW,PLAYER:PLAYER PLAYER,SNX:PLAYER PLAYER,CALIZ:PLAYER PLAYER,LAST:PLAYER TOKIO,PLAYER:PLAYER '
              'PLAYER,SNX:PLAYER PLAYER,CALIZ:CALIZ CALIZ,LAST:CALIZ CALIZ,TOKIO:TOKIO TOKIO,SNX:TOKIO TOKIO,SNX:TOKIO '
              'TOKIO,LAST:LAST LAST,CALIZ:CALIZ SNX,CALIZ:SNX PLAYER,SNX:SNX SNX,TOKIO:TOKIO Lastima,TOKIO:TOKIO '
              'TOKIO,CALIZ:TOKIO SNX,TOKIO:SNX SNX,LAST:LAST CALIZ,LAST:LAST LAST,PLAYER:PLAYER TOKIO,PLAYER:')
    _bv = [[x.split(':')[0].split(','), x.split(':')[1], 'votos 1–0' if x.split(':')[1] else '', '']
           for x in _crudo.split()]
    _bv[0][3] = '1570949682635481330'
    _h13 = {'servidor': '🔥LKR (Champios Legue)🐉', 'guild': '1558611504046153750', 'canal_id': '1564463626855645234',
            'msg_id': '1570949682635481330', 'cuando': '2026-11-13T23:53:11+00:00', 'texto': '', 'fecha': '13/11',
            'vidas': {'id': '1570949682635481330', 'n': 7, 'vidas': 5, 'ronda': '5 vidas', 'terminada': False,
                      'pub': 1794613991174, 'batallas': _bv}}
    # 👥 (punto 35) y una llave común de un Tier 3, tal como se leyó: INICIO (CEU, 01/11, msg 1566557928419233924), dos
    # triples en cuartos y la final sin jugar. La puerta contó 7 personas; el registro trae 6, porque los triples sin
    # ganador no dan filas: tiene que quedar la de la puerta
    _hini = {'servidor': 'Fms ceuta', 'guild': '1513624656538636459', 'canal_id': '1518202754294612028',
             'msg_id': '1566557928419233924', 'cuando': '2026-11-01T21:01:55.374000+00:00', 'fecha': '01/11',
             'autor': 'krishsss11111', 'autor_id': '1513620494199558295', 'menciones': {},
             'texto': '# INICIO \nMARCOS VS ADRIANEX VS GEOKA \nLVEL VS KRISH VS SHADOW \n\nSEMI FINAL\n[Marcos] VS '
                      '[Caliz] \n[Krish] VS [Geoka] \n\nFINAL\n[] VS []\n\nCAMPEON🏆\n\n\nSUB CAMPEON🥈 \n\nTERCER '
                      'PUESTO🥉\n\nMVP🌟\n\n@everyone'}
    # 👯 la llave publicada en dos mensajes: cada batalla una vez; las revanchas de un 5 vidas, todas
    _rp = {'n': 1, 'rondas': [{'r': 'Octavos', 'b': [[['Ana', 'Beto'], 'Ana', ''], [['Ana', 'Beto'], 'Ana', ''], [['Ana', 'Beto'], 'Beto', '']]},
                              {'r': '5 vidas', 'b': [[['Ana', 'Beto'], 'Ana', 'batalla 1'], [['Ana', 'Beto'], 'Ana', 'batalla 2']]}]}
    _rq = sin_batallas_repetidas(_rp)
    ok = [len(x['b']) for x in _rq['rondas']] == [2, 2] and len(_rp['rondas'][0]['b']) == 3 and sin_batallas_repetidas(_rq) is _rq
    mal += not ok
    print('   %s 👯 una batalla repetida por dos mensajes sale una vez; las revanchas de un 5 vidas, todas' % ('✅' if ok else '🔴'))
    # (los dos servidores suman sólo a la Temporada, como hoy: así no depende de `datos/niveles.json`)
    _solo = {'1558611504046153750', '1513624656538636459'}
    # (y el 18/11 ya guardado con su campeón, que esta corrida no vuelve a leer: se queda, pero sin el podio)
    _l18 = 'https://discord.com/channels/1558611504046153750/1564463626855645234/1572796666162057348'
    _ss = SIN_SUMAR
    with _tf.TemporaryDirectory() as _tmp:
        globals()['SIN_SUMAR'] = os.path.join(_tmp, 'llaves_sin_sumar.json')
        with io.open(SIN_SUMAR, 'w', encoding='utf-8') as f:
            json.dump({'162057348': dict(_r18, links=[_l18])}, f, ensure_ascii=False)
        try:
            _pv = para_ver([_h13, _hini], fuera=set(), solo_temp=_solo)
        except Exception as _e:                          # noqa: BLE001
            print('   🔴 para_ver() no armó el 5 vidas: %s' % str(_e)[:80])
            _pv = {}
        finally:
            globals()['SIN_SUMAR'] = _ss
    _pini = _pv.pop('119233924', {})
    _pv0 = next((v for k, v in _pv.items() if k != '162057348'), {})
    _bs0 = ((_pv0.get('rondas') or [{}])[0].get('b') or [])
    ok = (len(_pv) == 2 and not _pod(_pv0) and _pv0.get('sin_terminar') == 1 and len(_bs0) == 23 and not _bs0[-1][1]
          and sum(1 for t in _pv0.get('tabla') or [] if t[1] == EN_PIE) == 5)
    mal += not ok
    print('   %s y `para_ver()` entero, con el 13/11 crudo de #veredictos: sin campeón, 5 en pie y las 23 batallas'
          % ('✅' if ok else '🔴'))
    ok = _pv.get('162057348', {}).get('tabla') == _v18['tabla'] and _pv['162057348'].get('sin_terminar') == 1
    mal += not ok
    print('   %s … y el 18/11, guardado con Hedorah campeón y que esta corrida no vuelve a leer, queda sin el podio'
          % ('✅' if ok else '🔴'))

    print('\n  👥 «N raperos» en lo que no suma: la gente, no el formato (punto 35)')
    # DISOBEY (CEU, 25/09, msg 1553149282754760759), tal como está guardada: la página decía «10 raperos · No suma» y en
    # la llave hay 7 —LAST, Telmex y Krish vuelven a jugar en un cuarto de cuatro—
    _dis = {'n': 154760759, 'nombre': 'DISOBEY', 'sv': 'CEU', 'fecha': '25/09', 'escala': '8-15', 'participantes': 10,
            'ns': 1, 'links': ['https://discord.com/channels/1513624656538636459/1518202754294612028/1553149282754760759'],
            'rondas': [{'r': 'Cuartos', 'b': [[['TOXIKO', 'Krish'], 'TOXIKO', ''], [['Marcos', 'LAST'], 'Marcos', ''],
                                              [['LAST', 'Telmex', 'Dominick', 'Krish'], 'LAST', 'triple (4 bandas)'],
                                              [['Trot', 'Telmex'], 'Trot', '']]},
                       {'r': 'Semifinales', 'b': [[['Trot', 'TOXIKO'], 'Trot', ''], [['LAST', 'Marcos'], 'LAST', '']]},
                       {'r': 'Final', 'b': [[['Trot', 'LAST'], 'Trot', '']]}],
            'tabla': [['Trot', 'Campeón', 0], ['LAST', 'Subcampeón', 0], ['Marcos', 'Semifinal', 0],
                      ['TOXIKO', 'Semifinal', 0], ['Dominick', 'Cuartos', 0], ['Krish', 'Cuartos', 0],
                      ['Telmex', 'Cuartos', 0]]}
    _cdis = con_personas(_dis, None, 8)
    # RAP SIN GROSERIAS 1 (FDS, 11/10, msg 1558965596106793002), guardada sin la final: 8 personas, que llegan al mínimo.
    # No sumó porque FDS no sumaba cuando se leyó: decir «pide 8» con 8 sería mentir
    _rsg = {'n': 106793002, 'sv': 'FDS', 'participantes': 8, 'ns': 1,
            'rondas': [{'r': 'Cuartos', 'b': [[['Mato yt 🇵🇪🤡', 'Raizer'], 'Mato yt 🇵🇪🤡', ''], [['Artezzy', 'NXUZ'], 'Artezzy', ''],
                                              [['Chop', 'Abraham 🇻🇪'], 'Chop', ''],
                                              [['Vilca conchatumare🇵🇪', 'Leyenda'], 'Vilca conchatumare🇵🇪', '']]},
                       {'r': 'Semifinales', 'b': [[['Mato yt 🇵🇪🤡', 'Artezzy'], 'Mato yt 🇵🇪🤡', ''],
                                                  [['Chop', 'Vilca conchatumare🇵🇪'], 'Chop', '']]}],
            'tabla': [['Artezzy', 'Semifinal', 0], ['Vilca conchatumare🇵🇪', 'Semifinal', 0], ['Abraham 🇻🇪', 'Cuartos', 0],
                      ['Leyenda', 'Cuartos', 0], ['NXUZ', 'Cuartos', 0], ['Raizer', 'Cuartos', 0]]}
    # 2v2 1 (FDS, 25/09): una semifinal de equipos guardada, «Habraham 🇭🇳, Raizer» son dos (y sin partir, la cuenta
    # daba 4 igual: «habrahamraizer» y «cinexfilomato» en vez de los dos que pasaron. Por eso se mira quiénes)
    _2v2 = {'rondas': [{'r': 'Semifinales', 'b': [[['Habraham 🇭🇳, Raizer', 'Cinexfilo, Mato 🇵🇪'], 'Habraham 🇭🇳, Raizer', '']]}],
            'tabla': [['Cinexfilo', 'Semifinal', 0], ['Mato 🇵🇪', 'Semifinal', 0]]}
    _p18 = _pv.get('162057348', {})
    casos = [
        ('DISOBEY (CEU 25/09): 7 raperos y «pide 8», no los 10 del formato',
         _cdis.get('personas') == 7 and _cdis.get('pide') == 8),
        ('… y `participantes` sigue en 10: es la escala del motor (Dlx, 28/09), no se toca',
         _cdis.get('participantes') == 10 and _cdis.get('escala') == '8-15'),
        ('RAP SIN GROSERIAS 1 (FDS 11/10): 8 raperos, sin «pide» aunque el servidor pida 8: llegó al mínimo',
         con_personas(_rsg, None, 8).get('personas') == 8 and 'pide' not in con_personas(_rsg, None, 8)),
        ('un servidor que no suma entero (sin mínimo) no dice «pide»: «No suma al ranking», como antes',
         'pide' not in con_personas(_dis, None, 0) and con_personas(_dis, None, 0).get('personas') == 7),
        ('los equipos se cuentan de a uno: la semifinal del 2v2 1 (FDS 25/09) son Habraham, Raizer, Cinexfilo y Mato',
         personas_de(_2v2) == {'habraham', 'raizer', 'cinexfilo', 'mato'}),
        ('dos veces da lo mismo, y un «pide» viejo se va si ya no corresponde',
         con_personas(_cdis, 7, 8) == _cdis and 'pide' not in con_personas(_cdis, 7, 0)),
        ('`para_ver()`, INICIO (CEU 01/11): los 7 que contó la puerta —el registro sólo trae 6— y «pide 8»',
         _pini.get('personas') == 7 and _pini.get('pide') == 8 and len(personas_de(_pini)) == 6
         and _pini.get('participantes') == 7),
        ('`para_ver()`, el 5 vidas del 13/11 de #veredictos, que no trae texto: 7 raperos (no 0) y «pide 8»',
         _pv0.get('personas') == 7 and _pv0.get('pide') == 8),
        ('`para_ver()`, el 18/11 guardado antes, que no se vuelve a leer: 6 raperos y «pide 8», por el guild de su link',
         _p18.get('personas') == 6 and _p18.get('pide') == 8 and _guild_de(_p18) == '1558611504046153750'),
    ]
    # 🔴 (revisión del 20/11/2026) lo guardado sin plantel, sólo si cuadra con el formato. A NOBITA LE ESTAN PEGANDO (CEU
    # 26/09, msg 1553344945312497667) tal como está guardada: una sola semifinal, Marcos contra Adrianex, y participantes
    # 5. Contada en el registro daba «2 raperos · No suma: pide 8»; queda sin `personas`, con sus 5 y «No suma». DISOBEY
    # (7 + 3 que vuelven a jugar = 10) y TIRAR MORBO (CEU 27/09, cuartos guardados dos veces: 7 + 2 = 9), sí
    _nob = {'n': 112497667, 'nombre': 'A NOBITA LE ESTAN PEGANDO', 'sv': 'CEU', 'fecha': '26/09', 'participantes': 5,
            'escala': '4-7', 'ns': 1,
            'links': ['https://discord.com/channels/1513624656538636459/1518202754294612028/1553344945312497667'],
            'rondas': [{'b': [[['Marcos', 'Adrianex'], 'Marcos', '']], 'r': 'Semifinales'}],
            'tabla': [['Adrianex', 'Semifinal', 0]]}
    _q = [[['Majiztral', 'Ivan'], 'Majiztral', ''], [['Trot', 'Teito'], 'Trot', ''],
          [['Marcos', 'Krish', 'Kaotiko🇪🇸'], 'Marcos', 'triple (3 bandas)'], [['Teito', 'Krish'], 'Teito', '']]
    _tm = {'participantes': 9, 'rondas': [{'r': 'Cuartos', 'b': _q + _q}, {'r': 'Final', 'b': [[['Majiztral', 'Teito'], 'Majiztral', '']]}],
           'tabla': [['Majiztral', 'Campeón', 0], ['Teito', 'Subcampeón', 0], ['Marcos', 'Semifinal', 0],
                     ['Trot', 'Semifinal', 0], ['Ivan', 'Cuartos', 0], ['Kaotiko🇪🇸', 'Cuartos', 0], ['Krish', 'Cuartos', 0]]}
    _ss = SIN_SUMAR
    with _tf.TemporaryDirectory() as _tmp:
        globals()['SIN_SUMAR'] = os.path.join(_tmp, 'llaves_sin_sumar.json')
        with io.open(SIN_SUMAR, 'w', encoding='utf-8') as f:
            json.dump({'112497667': _nob, '154760759': _dis}, f, ensure_ascii=False)
        try:
            _pvn = para_ver([], fuera=set(), solo_temp=_solo)
            # ⚠️ y un servidor que no suma entero (`fuera`) tampoco dice «pide 8», aunque también suma sólo a la Temporada:
            # INICIO (CEU 01/11) con CEU apagado
            _pvf = para_ver([_hini], fuera={'1513624656538636459'}, solo_temp=_solo).get('119233924', {})
        except Exception as _e:                          # noqa: BLE001
            print('   🔴 para_ver() con lo guardado: %s' % str(_e)[:80])
            _pvn, _pvf = {}, {}
        finally:
            globals()['SIN_SUMAR'] = _ss
    casos += [
        ('A NOBITA (CEU 26/09), guardada con una sola semifinal: no cuadra con sus 5 y queda sin «2 raperos · pide 8»',
         personas_que_cuadran(_nob) is None and 'personas' not in _pvn.get('112497667', {'personas': 1})
         and 'pide' not in _pvn.get('112497667', {'pide': 1})),
        ('… DISOBEY (7 + 3 = 10) y TIRAR MORBO (7 + 2 = 9, con sus cuartos dos veces), sí: 7 raperos',
         personas_que_cuadran(_dis) == 7 and personas_que_cuadran(_tm) == 7
         and _pvn.get('154760759', {}).get('personas') == 7 and _pvn['154760759'].get('pide') == 8),
        ('INICIO (CEU 01/11) con CEU sin sumar: 7 raperos y sin «pide» (no suma nada, no es por la gente)',
         _pvf.get('personas') == 7 and 'pide' not in _pvf),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    print('\n  🏁 qué se le pregunta al organizador')
    import datetime as _dt
    _rem = ('▪️ [Six 🇻🇪] 🆚 [Hinjkybesuk 🇻🇪] 🆚 [Jupiter 🇲🇽] 🆚 [Guess 🇻🇪]\n'
            '▪️ [Lvel 🇻🇪] 🆚 [Valdoza 🇨🇱] 🆚 [tnr :Espana:]  🆚 [JJ :Espana:]\n'
            '▪️ [makmah 🇻🇪 Liam] 🆚 [Verc 🇻🇪 seko boy🇨🇴]\n▪️ [Guess Bna 6] 🆚 [TNR JJ]')
    _den = ('Velatz 🇨🇱 🆚 Player 🇻🇪 🆚 Prosu 🇨🇴\nYinn 🆚 makma\n'
            'Prosu velatz player erian 7 🆚 Nc jupiter Agustín Cinexfilo MCO')
    _bien = ('⌞Ana⌝ 🆚 ⌞Beto⌝\n⌞Caro⌝ 🆚 ⌞Dani⌝\n⌞Seko Boy🇨🇴⌝ 🆚 ⌞Kun Z⌝\n⌞Ana⌝ 🆚 ⌞Caro⌝\n'
             'Pain 🇨🇴 + BNA 🇦🇷 🆚 Uzi + Makma')
    _ahora = _dt.datetime(2026, 10, 12, 16, tzinfo=_dt.timezone.utc)
    _g = {'llaves': [{'autor_id': '9', 'msg_id': '1', 'canal_id': '2', 'cuando': '2026-10-12T02:00:00+00:00',
                      'texto': _bien}]}
    _ds = [('X', 'FINAL', None, 'última ronda y no dice campeón', ['Ana', 'Caro'])]
    _gv = {'llaves': [dict(_g['llaves'][0], cuando='2026-09-28T02:32:26+00:00')]}
    _gr = {'llaves': [dict(_g['llaves'][0], texto=_rem)]}
    # el #675 y su pedazo repostado, el #730 (21/11/2026): las dos semis y la final por equipos
    _p675 = [{'ladoA': 'FAMILIAFORTUNAYEXITO 🇨🇱 + CRONOX 🇨🇱 + PRAISERIZA 🇻🇪', 'ladoB': 'MCO 🇦🇷 + ERIAN 🇵🇦 + MAKMAH 🇻🇪'},
             {'ladoA': 'COLESITO 🇨🇴 + LRS 🇦🇷 + INHUMAN 🇦🇷', 'ladoB': 'PARIA 🇦🇷 + STATUS 🇻🇪 + ZIGNOS 🇩🇴'},
             {'ladoA': 'FAMILIAFORTUNAYEXITO + CRONOX + PRAISERIZA + MCO', 'ladoB': 'COLESITO + INHUMAN + LRS + ZIGNOS'}]
    _c675 = {'n': 675, 'sv': 'FFA', 'fecha': '21/11', 'nombre': 'DESGRACIAS EN TOKYO VOL 33 PANDILLAS', 'rondas': [
        {'b': [[['familiafortunayexito, Cronox, PRAISERIZA', 'MCO, Erian, Makmah']],
               [['Colesito, LRS, Inhuman', 'Paria, Status, Zignos']]]},
        {'b': [[['familiafortunayexito, Cronox, PRAISERIZA, MCO', 'Colesito, Inhuman, LRS, Zignos']]]}]}
    _d836 = {'sv': 'FFA', 'fecha': '24/12', 'nombre': 'X', 'rondas': [{'b': [[['Ana', 'Beto']], [['Caro', 'Dani']], [['Ana', 'Caro']]]}]}
    casos = [
        ('la llave que junta sin «+» a gente que jugó suelta (Rempalago, DENME MODERADOR): sí',
         junta_sin_mas([_rem]) and junta_sin_mas([_den])),
        ('una llave normal, con nombres de dos palabras y equipos con «+»: no', not junta_sin_mas([_bien])),
        ('a la normal y fresca se le pregunta', bool(para_organizador(_g, 'X', 'FFA', '12/10', _ds, ahora=_ahora))),
        # 🔁 antes de preguntar, tres relecturas (16/10/2026): la primera vez se anota, cada corrida suma una, y lo
        # que se resolvió sale de la cola
        ('una llave incompleta se relee 3 corridas antes de preguntar', _prueba_releer()),
        ('a la que junta sin «+», nada', para_organizador(_gr, 'X', 'FFA', '12/10', _ds, ahora=_ahora) is None),
        ('ni a una de hace dos semanas', para_organizador(_gv, 'X', 'FFA', '12/10', _ds, ahora=_ahora) is None),
        # 👯 el #457 (12/10/2026): el mismo evento por equipos, con los equipos escritos de otra manera
        ('un pedazo de una llave por equipos ya cargada, con los equipos escritos de otra manera: es la misma',
         ya_cargada('(sin titulo)', 'FFA', '06/10',
                    [{'ladoA': 'Ana + Beto', 'ladoB': 'Caro + Dani'}, {'ladoA': 'Eze + Fer', 'ladoB': 'Gus + Hugo'},
                     {'ladoA': 'Ana + Beto', 'ladoB': 'Eze + Fer'}],
                    cargadas=[{'n': 414, 'sv': 'FFA', 'fecha': '06/10', 'nombre': 'VOL 26 PANDILLAS', 'rondas': [
                        {'b': [[['Beto, Ana', 'Dani, Caro']], [['Fer, Eze', 'Hugo, Gus']]]},
                        {'b': [[['Beto, Ana', 'Fer, Eze']]]}]}]) == 414),
        # 👯 el #836 y el #837 (24/12/2026): se va el que tiene menos batallas, no el que entró después
        ('de dos copias del mismo evento se va la más chica; con las mismas batallas, la que entró después',
         duplicados_cargados([dict(_d836, n=836), dict(_d836, n=837, rondas=_d836['rondas'] + [{'b': [[['Hugo', 'Ivan']]]}])])
         == [(836, 837, 3, 3)]
         and duplicados_cargados([dict(_d836, n=836), dict(_d836, n=837)]) == [(837, 836, 3, 3)]),
        # 👯 el #730 (21/11/2026): el pedazo repostado del #675 con el nombre sin los «__» era otro número
        ('el mismo nombre escrito distinto (sin los «__») es otro número: el pedazo repostado es el ya cargado (#730 = '
         '#675); releer el propio #675 no se saltea',
         ya_cargada('DESGRACIAS EN TOKYO VOL 33 PANDILLAS', 'FFA', '21/11', _p675,
                    cargadas=[_c675], eventos={('__ DESGRACIAS EN TOKYO VOL 33 PANDILLAS __', 'FFA', '21/11'): 675}) == 675
         and ya_cargada('__ DESGRACIAS EN TOKYO VOL 33 PANDILLAS __', 'FFA', '21/11', _p675, cargadas=[_c675],
                        eventos={('__ DESGRACIAS EN TOKYO VOL 33 PANDILLAS __', 'FFA', '21/11'): 675}) is None
         and ya_cargada('DESGRACIAS EN TOKYO VOL 33 PANDILLAS', 'FFA', '21/11', _p675, cargadas=[_c675], eventos={}) is None),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # ⚖️ EL #597 RED BULL COLOMBIA (LKR, 09/11/2026): la final la decía sólo #veredictos, el veredicto venció a los 7 días
    # y el evento cargado —campeón Richard— volvía «sin campeón». Del evento cargado vuelve la final, y nada más
    print('\n  ⚖️ lo que decidió #veredictos y ya venció')
    _c597 = {'n': 597, 'nombre': 'RED BULL COLOMBIA', 'sv': 'LKR', 'fecha': '09/11',
             'links': ['https://discord.com/channels/1558611504046153750/1560645507095728278/1569438907714769002'],
             'rondas': [{'r': 'Cuartos', 'b': [[['Richard', 'Mosqui'], 'Richard', ''],
                                               [['Majiztral 🇨🇴', 'RICARD'], '', 'sin ganador: espera en ✅ Decidir']]},
                        {'r': 'Final', 'b': [[['Richard', 'Vandu'], 'Richard', 'ganador según #veredictos']]}]}
    _otra = dict(_c597, n=601, nombre='(sin titulo)', links=[], rondas=[])
    _k597 = lambda x: {'ricard': 'richard'}.get(E.norm(x), E.norm(x))      # noqa: E731  (el ranking: RICARD es Richard)
    _fin = ('RED BULL COLOMBIA', 'FINAL', 'RICARD vs VANDU', 'última ronda y no dice campeón', ['RICARD', 'VANDU'])
    _cua = ('RED BULL COLOMBIA', 'CUARTOS', 'Majiztral 🇨🇴 vs RICARD', 'no aparece nadie después',
            ['Majiztral 🇨🇴', 'RICARD'])
    _rv0 = de_veredicto_cargado([_cua, _fin], _c597, _k597)
    _g597 = {'llaves': [{'msg_id': '1569438907714769002'}]}
    casos = [
        ('el grupo es el evento cargado por el mensaje de su llave, aunque se llame distinto; sin el mensaje, por el '
         'nombre, y un «(sin titulo)» sin mensaje no es ninguno',
         (cargada_de(_g597, 'OTRO NOMBRE', 'LKR', '09/11', [_c597, _otra]) or {}).get('n') == 597
         and (cargada_de({'llaves': [{'msg_id': '1'}]}, 'RED BULL COLOMBIA', 'LKR', '09/11', [_c597]) or {}).get('n')
         == 597 and cargada_de({'llaves': [{'msg_id': '1'}]}, '(sin titulo)', 'LKR', '09/11', [_otra]) is None),
        ('la final que dijo #veredictos vuelve del evento cargado, con el lado como lo escribe la llave (RICARD)',
         [(d[1], g_) for d, g_ in _rv0] == [('FINAL', 'RICARD')]),
        ('y la de cuartos que el evento cargado tiene sin ganador sigue siendo una duda',
         not any(d is _cua for d, _g in _rv0)),
        ('lo que el evento cargado ganó sin #veredictos no vuelve: eso es otra cosa (la copia, R4 de ✅ Decidir)',
         de_veredicto_cargado([_fin], dict(_c597, rondas=[{'r': 'Final', 'b': [[['Richard', 'Vandu'], 'Richard', '']]}]),
                              _k597) == []),
        ('ni si los lados no son los mismos', de_veredicto_cargado(
            [_fin[:4] + (['RICARD', 'MOSQUI'],)], _c597, _k597) == []),
    ]
    # ⚖️ lo que suma `main()` (revisión del frente, 20/11/2026): la final vuelve como fila, con la misma nota, y la duda
    # sale de las que se preguntan. Con un veredicto de esa pareja todavía en la memoria, en cambio, no: es una revancha
    # o una corrección (`ganador_por_veredicto()` da `None` a propósito), y se le pregunta a Dlx
    _b597 = {'evento': 'RED BULL COLOMBIA', 'servidor': 'LKR', 'fecha': '09/11', 'participantes': 16}
    _nv, _dq, _rv1 = sumar_veredicto_vencido([_b597], [_cua, _fin], _c597, _b597, 'RED BULL COLOMBIA', 'LKR', '09/11',
                                             16, _k597)
    _h597 = [{'guild': '1558611504046153750', 'cuando': '2026-11-10T02:00:00+00:00'}]
    _vv = [{'g': '1558611504046153750', 'a': 'RICARD', 'b': 'VANDU', 'ganador': 'VANDU',
            'pub': int(datetime.datetime(2026, 11, 10, 3, 0, tzinfo=datetime.timezone.utc).timestamp() * 1000)}]
    _nv2, _dq2, _rv2 = sumar_veredicto_vencido([_b597], [_cua, _fin], _c597, _b597, 'RED BULL COLOMBIA', 'LKR', '09/11',
                                               16, _k597, vigente=lambda lados: veredicto_vigente(lados, _h597, _vv))
    casos += [
        ('el #597 en `main()`: la final vuelve como una fila RICARD gana a VANDU con «ganador según #veredictos», y en '
         'las dudas queda sólo la de cuartos',
         [(f['ronda'], f['ladoA'], f['ladoB'], f['ganador'], f['notas']) for f in _nv]
         == [('final', 'RICARD', 'VANDU', 'RICARD', 'ganador según #veredictos')] and _dq == [_cua]),
        ('pero con un veredicto de esa pareja todavía en la memoria (otro ganador: una revancha), no vuelve nada: la duda '
         'se queda para Dlx', _nv2 == [] and _rv2 == [] and _dq2 == [_cua, _fin]
         and veredicto_vigente(['RICARD', 'VANDU'], _h597, _vv) and not veredicto_vigente(['RICARD', 'VANDU'], _h597, [])
         and not veredicto_vigente(['RICARD', 'VANDU'], [{'guild': '1', 'cuando': _h597[0]['cuando']}], _vv)),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🗑️ RANKED 1 (FDS, #627): se publicó el 10/11 a las 6:53 PM ET (1569862472523980801, seis octavos), el organizador
    # la borró y el 12/11 a las 7:35 PM la volvió a publicar completa (1570597974667432037). Esa noche se votaron 11
    # batallas en #votaciones (1569865021301858345, otro canal). La lectura del 16/11 ya no trae el mensaje del 10/11
    print('\n  🗑️ la llave que se borró y se volvió a publicar')
    _gfd, _cfd, _cvo = '1489848581203689535', '1500675902042931280', '1536574435761332334'
    _lnk = lambda c, m: 'https://discord.com/channels/%s/%s/%s' % (_gfd, c, m)      # noqa: E731
    _l_o, _l_p = _lnk(_cfd, '1569862472523980801'), _lnk(_cfd, '1570597974667432037')
    _oct6 = [('Scot 🇦🇷', 'Raizer🇵🇪'), ('Dios 🇲🇽', 'Lrs🇦🇷'), ('CRK 🇲🇽', 'Soul B 🇨🇱'),
             ('Leyenda.X5 🇦🇷', 'Artezzy 🇵🇪'), ('Scot 🇦🇷', 'Nxuz🇵🇪'), ('CrisZJ 🇵🇪', 'Mat MC 🇧🇴')]
    _ver = lambda bs: '`[ OCTAVOS ]`\n' + '\n'.join('⌞%s⌝ 🆚 ⌞%s⌝' % b for b in bs)    # noqa: E731
    # la del 12/11, como la escribió el organizador
    _P = {'msg_id': '1570597974667432037', 'guild': _gfd, 'canal_id': _cfd, 'servidor': 'FDS',
          'cuando': '2026-11-13T00:35:37.460000+00:00',
          'texto': 'RANKED | #1\n\nOCTAVOS DE FINAL | 4x4 - 5 entradas\n\n'
                   + '\n'.join('%s [ %s ] vs [ %s ]' % (n, a, b) for n, (a, b) in zip(
                       '①②③④①②③④', _oct6 + [('Calíz 🇲🇽', 'Mcarepa 🇻🇪'), ('OKAM🇨🇷', 'Vilca🇧🇲')]))
                   + '\n\nCUARTOS DE FINAL  | MIN. IDA Y VUELTA\n\n① [ Raizer🇵🇪 ] vs [ Dios 🇲🇽 ]\n'
                     '② [ Nxuz🇵🇪 ] vs [ CrisZJ 🇵🇪 ]\n③  [ Soul B 🇨🇱 ] vs [ Artezzy 🇵🇪 ]\n'
                     '④ [ Mcarepa 🇻🇪 ] vs [ OKAM🇨🇷 ]'}
    _gP = lambda: {'llaves': [dict(_P)], 'plantel': plantel(_P['texto'])}          # noqa: E731
    # la del 10/11, como la guardó #veredictos (`datos/veredictos.json`): en FDS ese canal también es de veredictos
    _O = {'id': '1569862472523980801', 'g': _gfd, 'canal': _cfd, 'pub': 1794354780084, 'texto': _ver(_oct6)}
    _V = {'id': '1569865021301858345', 'g': _gfd, 'canal': _cvo, 'pub': 1794355387760, 'texto': _ver([
        ('CALIZ', 'MCAREPA'), ('NC', 'RAIZER'), ('DIOS', 'LRS'), ('CRK', 'SOUL B'), ('ARTESI', 'MITO.X10'),
        ('NXUZ', 'SCOT'), ('CRISZJ', 'MATO MC')])}
    _leidos = {'1570597974667432037', '1570572793651798197'}
    _bor = lambda ver=(_O, _V), rl=None, le=_leidos, cg=(), ns=('RANKED 1',): fecha_de_la_borrada(   # noqa: E731
        _gP(), publicaciones_conocidas(list(ver), rl), le, 'FDS', ns, list(cg))
    _b0 = _bor()
    _c627 = {'n': 627, 'nombre': 'RANKED 1', 'sv': 'FDS', 'fecha': '12/11', 'links': [_l_p]}
    # la cola de relectura, como la deja `marcar_releer()` con la llave del 10/11
    _rl = {}
    marcar_releer({'llaves': [{'msg_id': '1569862472523980801', 'canal_id': _cfd, 'texto': _ver(_oct6)}]},
                  'RANKED 1', 'FDS', '10/11', _rl)
    _rl = guardar_releer(_rl, aplicar=False)
    _gPb = dict(_gP(), _borrada=_b0 or {})
    _rlP = {}
    marcar_releer(_gPb, 'RANKED 1', 'FDS', '10/11', _rlP)
    _rlP = guardar_releer(_rlP, aplicar=False)
    casos = [
        ('la del 12/11 sin cargar lleva la fecha del 10/11 y, primero, el link del mensaje borrado; fecha_de() la dice',
         bool(_b0) and _b0['fecha'] == '10/11' and _b0['links'] == [_l_o] and fecha_de(_gPb) == '10/11'
         and links_del_grupo(_gPb) == [_l_o, _l_p] and '6 de 8 parejas de octavos' in _b0['por']),
        ('ya cargada (el #627, por el link de su mensaje), no se toca: corregirla es una pregunta para Dlx; tampoco si '
         'se cargó con otro nombre',
         _bor(cg=[_c627]) is None and _bor(cg=[dict(_c627, nombre='(sin titulo)')]) is None),
        ('ni con su mismo nombre, servidor y fecha cargado aunque sin el link (una llave cargada a mano)',
         _bor(cg=[dict(_c627, links=[])]) is None and bool(_bor(cg=[dict(_c627, links=[], nombre='RANKED 2')]))),
        ('si la lectura trae el mensaje del 10/11, agrupar() ya decidió: no es una borrada',
         _bor(le=_leidos | {'1569862472523980801'}) is None),
        ('#votaciones no: 4 de sus 7 octavos están en la llave, pero es otro canal y el mensaje sigue ahí',
         _bor(ver=[_V]) is None),
        ('más de 3 días antes, o después, no es esta llave',
         _bor(ver=[dict(_O, pub=_O['pub'] - 2 * 86400000)]) is None
         and _bor(ver=[dict(_O, pub=1794530137460 + 60000)]) is None),
        ('con 2 parejas iguales no alcanza aunque sean la mitad: se repiten entre eventos (DIOS vs RAIZER en RANKED 2)',
         _bor(ver=[dict(_O, texto=_ver(_oct6[:2] + [('Okam', 'Ezze'), ('Tomy', 'Luck')]))]) is None),
        ('ni 3 de 8: menos de la mitad',
         _bor(ver=[dict(_O, texto=_ver(_oct6[:3] + [('Okam', 'Ezze'), ('Tomy', 'Luck'), ('Izaya', 'Choza'),
                                                    ('Nito', 'Tokio'), ('Showsero', 'Vilca')]))]) is None),
        ('ni con otra primera ronda (los mismos seis, como cuartos)',
         _bor(ver=[dict(_O, texto=_ver(_oct6).replace('OCTAVOS', 'CUARTOS'))]) is None),
        ('la cola de relectura guarda la primera ronda, y con ella alcanza aunque #veredictos ya no la tenga',
         _rl.get('1569862472523980801', {}).get('ronda') == 'OCTAVOS'
         and len(_rl['1569862472523980801'].get('pares') or []) == 6
         and (_bor(ver=(), rl=_rl) or {}).get('fecha') == '10/11'),
        ('una entrada de la cola sin parejas (las de antes) no cuenta',
         _bor(ver=(), rl={'1569862472523980801': {'canal': _cfd, 'sv': 'FDS', 'evento': 'RANKED 1'}}) is None),
        ('la del 12/11 que sigue esperando guarda la borrada (antes), y la corrida siguiente la conserva sin nada más',
         _rlP.get('1570597974667432037', {}).get('antes') == [_l_o]
         and (_bor(ver=(), rl=_rlP) or {}).get('fecha') == '10/11'),
        ('la que ya se cargó con la fecha del 10/11 la conserva, con su link viejo, aunque nadie recuerde la borrada',
         (_bor(ver=(), cg=[dict(_c627, fecha='10/11', links=[_l_o, _l_p])]) or {}).get('links') == [_l_o]
         and (_bor(ver=(), cg=[dict(_c627, fecha='10/11', links=[_l_o, _l_p])]) or {}).get('fecha') == '10/11'),
        ('y si el mensaje viejo está en la lectura, o la cargada ya es de esa fecha, no hay nada que conservar',
         _bor(ver=(), cg=[dict(_c627, fecha='10/11', links=[_l_o, _l_p])], le=_leidos | {'1569862472523980801'})
         is None and _bor(ver=(), cg=[dict(_c627, links=[_l_o, _l_p])]) is None),
        ('un 5 vidas o un pedazo suelto (_chico) no se buscan',
         fecha_de_la_borrada({'llaves': [dict(_P, _chico=True)]}, publicaciones_conocidas([_O]), _leidos, 'FDS',
                             cargadas=[]) is None
         and fecha_de_la_borrada({'llaves': [dict(_P, vidas={'x': 1})]}, publicaciones_conocidas([_O]), _leidos,
                                 'FDS', cargadas=[]) is None),
    ]
    # 🔴 (revisión del frente, 20/11/2026) LA FECHA DE LA BORRADA SE GUARDA, como el nombre: a los 21 días #veredictos se
    # olvida y la cola sólo anota las incompletas; una llave sin cargar («No cuenta», en ✅ Decidir, retenida) pasaba a
    # leerse con su propia fecha y entraba como otro evento. Lo guardado (`borradas` de `NOMBRES`) no vence
    _gb0 = dict(_gP(), _borrada=_b0 or {})
    _guard = borradas_a_guardar([_gb0], {})
    _sinmem = (lambda: fecha_de_la_borrada(_gP(), publicaciones_conocidas((), None, _guard), _leidos, 'FDS', ('RANKED 1',),
                                           []))()
    # y lo que hace `main()`: el grupo de RANKED 1, sin el #627 cargado y con él; y el nombre guardado, también para la borrada
    _gm1, _gm2 = _gP(), _gP()
    _mb1 = marcar_borradas([_gm1], publicaciones_conocidas([_O, _V]), _leidos, {}, [])
    _mb2 = marcar_borradas([_gm2], publicaciones_conocidas([_O, _V]), _leidos, {}, [_c627])
    _nomR = {'nombre': 'RANKED 1', 'anuncio': '', 'sv': 'FDS', 'autor_h': ''}
    casos += [
        ('la del 12/11 sin cargar, sin #veredictos ni la cola, sigue del 10/11 con lo guardado (el mensaje borrado, su '
         'primera ronda y su fecha)', set(_guard) == {'1569862472523980801'} and _guard['1569862472523980801']['fecha']
         == '10/11' and len(_guard['1569862472523980801']['pares']) == 6 and (_sinmem or {}).get('fecha') == '10/11'),
        ('y lo ya guardado no se vuelve a guardar', borradas_a_guardar([_gb0], _guard) == {}),
        ('el «por» dice que esta lectura ya no lo trae, no que se borró (la regla no lo comprueba)',
         'esta lectura ya no lo trae' in (_b0 or {}).get('por', '') and 'ya no está' not in (_b0 or {}).get('por', '')),
        ('en `main()`: RANKED 1 sin el #627 cargado queda del 10/11 con los links [10/11, 12/11]; con el #627, nada',
         [(n, f, b['fecha']) for n, _s, f, b in _mb1] == [('RANKED 1', '12/11', '10/11')] and fecha_de(_gm1) == '10/11'
         and links_del_grupo(_gm1) == [_l_o, _l_p] and _mb2 == [] and not _gm2.get('_borrada')),
        ('y el nombre que se guarda para el grupo va también al mensaje borrado (por ahí cruza el calendario)',
         nombres_de_la_borrada(_gm1, {'1570597974667432037': _nomR}, {}) == {'1569862472523980801': _nomR}
         and nombres_de_la_borrada(_gm1, {}, {'1569862472523980801': _nomR, '1570597974667432037': _nomR}) == {}
         and nombres_de_la_borrada(_gm2, {'1570597974667432037': _nomR}, {}) == {}),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 👥 LA BANDERA DENTRO DE UNA LLAVE (auditoría del 19/11/2026, punto 15): el mismo nombre con otra bandera en dos
    # batallas de la misma ronda, y la bandera del equipo entre rondas. Las llaves, recortadas de las de verdad; la
    # Lista, las firmas y las inscripciones van de mentira y fijas —como pasa en el caché—, para que la prueba no
    # dependa de la Lista de hoy
    print('\n  la bandera dentro de una llave: dos con el mismo nombre, y la del equipo')
    _hm_antes = (_POR_BANDERA.get('d'), _PERS[0], _INSC[0], dict(_PERS_SV))
    _POR_BANDERA['d'] = ({'number': ('Number', 'uy', '458'), 'numberve': ('Number VE', 've', '131'),
                          'abraham': ('Abraham', 've', '148'), 'abrahamh': ('AbrahamH', 'sv', '102'),
                          'zetryko': ('Zetryko', 'cl', '661'), 'jeixder': ('JEIXDER', 'pe', '123'),
                          'eze': ('Eze', 'ar', '341')},
                         {('number', 'uy'): {'458'}, ('number', 've'): {'131'}, ('abraham', 've'): {'143'},
                          ('abraham', ''): {'102'}, ('zetryko', 'cl'): {'661'}, ('jeixder', 'ar'): {'123'},
                          ('jeixder', 'pe'): {'123'}})
    _POR_BANDERA.pop('memo', None)
    _PERS[0] = ({'number': {'id:458'}, 'numberve': {'id:131'}, 'abraham': {'id:148'}, 'zetryko': {'id:661'},
                 'jeixder': {'id:123'}, 'eze': {'id:341'}, 'ezee': {'id:341'}},
                {'id:458', 'id:131', 'id:148', 'id:661', 'id:123', 'id:341'})
    # la inscripción que causaba la fusión: la única de CH es «Number 🇻🇪»; la de FDS, «Abraham» sin bandera
    _INSC[0] = {'CH': ['Number 🇻🇪'], 'FDS': ['Abraham'], 'ACAD': ['Zetryko 🇨🇱', 'Jeixder 🇦🇷']}
    _PERS_SV.clear()
    _PERS_SV.update({'CH': {}, 'FDS': {}, 'ACAD': {}})
    try:
        _g = {'CH': '1074328197400887388', 'FDS': '1489848581203689535', 'ACAD': '765045834647339038'}
        _gg = ('# GG SANGRERAP 1\n`[ OCTAVOS ]`\n⌞Luck 🇵🇾⌝ 🆚 ⌞Artezzy 🇵🇪⌝\n⌞Sin límites 🇵🇪⌝ 🆚 ⌞Abraham 🇻🇪⌝\n'
               '⌞Mato 🇧🇴⌝ 🆚 ⌞ChopAntiTrans🇭🇳⌝\n⌞Abraham 🇭🇳⌝ 🆚 ⌞Leyenda.X5 🇦🇷⌝\n`[ CUARTOS ]`\n'
               '⌞Luck 🇵🇾⌝ 🆚 ⌞Sin límites 🇵🇪⌝\n⌞ChopAntiTrans🇭🇳⌝ 🆚 ⌞Abraham 🇭🇳⌝\n`[ FINAL ]`\n'
               '⌞Sin límites 🇵🇪⌝ 🆚 ⌞ChopAntiTrans🇭🇳⌝\nCAMPEÓN: ChopAntiTrans🇭🇳')
        _hgg = {'texto': _gg, 'guild': _g['FDS'], 'servidor': 'FDS', 'fecha': '14/10'}
        _fgg = marcar_revividos(filas_de(_hgg)[0], [_gg])
        _mj = ('# MANIJA Y NUEVA ERA VOL.1\n`[ OCTAVOS ]`\n⌞Blitz 🇵🇪⌝ 🆚 ⌞Number 🇺🇾⌝ 🆚 ⌞Iguana 🇵🇪⌝\n'
               '⌞Number 🇻🇪⌝ 🆚 ⌞el familiar⌝ 🆚 ⌞Xclusivo 🇻🇪⌝\n⌞Snow 🇨🇴⌝ 🆚 ⌞NC 🇪🇬⌝\n⌞Soul B 🇨🇱⌝ 🆚 ⌞Cronox 🇨🇱⌝\n'
               '`[ CUARTOS ]`\n⌞Number 🇺🇾⌝ 🆚 ⌞Makma 🇻🇪⌝\n⌞Snow 🇨🇴⌝ 🆚 ⌞Soul b 🇨🇱⌝\n`[ FINAL ]`\n'
               '⌞Makma 🇻🇪⌝ 🆚 ⌞Soul b 🇨🇱⌝\nCAMPEÓN: Soul b 🇨🇱')
        _fmj, _dmj, _s = filas_de({'texto': _mj, 'guild': _g['CH'], 'servidor': 'CH', 'fecha': '29/09'})
        _fb = ('# FAT BATTLES FECHA 6\n`[ OCTAVOS ]`\n⌞ZETRYKO 🇨🇴⌝ 🆚 ⌞ANDY 🇵🇪⌝\n⌞ZETRYKO 🇨🇱⌝ 🆚 ⌞GEOKA 🇦🇷⌝\n'
               '⌞PANCHOK 🇨🇱⌝ 🆚 ⌞DAMIAN 🇵🇪⌝\n⌞ECLIPSE 🇨🇱⌝ 🆚 ⌞VR 🇨🇴⌝\n`[ CUARTOS ]`\n⌞ANDY 🇵🇪⌝ 🆚 ⌞ZETRYKO 🇨🇱⌝\n'
               '⌞PANCHOK 🇨🇱⌝ 🆚 ⌞ECLIPSE 🇨🇱⌝\n`[ FINAL ]`\n⌞ZETRYKO 🇨🇱⌝ 🆚 ⌞ECLIPSE 🇨🇱⌝\nCAMPEÓN: ZETRYKO 🇨🇱')
        _ffb = marcar_revividos(filas_de({'texto': _fb, 'guild': _g['ACAD'], 'servidor': 'ACAD', 'fecha': '09/10'})[0],
                                [_fb])
        _vh = ('# VALHALLA VOL1\n`[ CUARTOS ]`\n⌞WARRIORVID 🇨🇴⌝ 🆚 ⌞JEIXDER 🇦🇷⌝\n⌞JEIXDER🇵🇪⌝ 🆚 ⌞NXUZ 🇵🇪⌝\n'
               '`[ FINAL ]`\n⌞WARRIORVID 🇨🇴⌝ 🆚 ⌞JEIXDER🇵🇪⌝\nCAMPEÓN: WARRIORVID 🇨🇴')
        _fvh = marcar_revividos(filas_de({'texto': _vh, 'guild': _g['ACAD'], 'servidor': 'ACAD', 'fecha': '04/10'})[0],
                                [_vh])
        _six = '`[ OCTAVOS ]`\n⌞six🇮🇶⌝ 🆚 ⌞Romeo🇲🇽⌝\n⌞six🇦🇷⌝ 🆚 ⌞Monet 🇲🇽⌝\n`[ FINAL ]`\n⌞six🇦🇷⌝ 🆚 ⌞Romeo🇲🇽⌝'

        # entre rondas, la bandera del equipo: las filas como las deja el lector
        def _fr(r, a, b, n=''):
            return {'evento': 'X', 'servidor': 'FFA', 'fecha': '01/11', 'ronda': r, 'ladoA': a, 'ladoB': b,
                    'ganador': a, 'notas': n}
        _ids = marcar_revividos([_fr('semifinales', 'GUESS + nemmii_as', '.SosaATR + ONDADISKO 🇨🇱 🇺🇾'),
                                 _fr('final', 'PRESAGIO 🇦🇷 + NC 🇦🇷 + AGUSTÍN51K',
                                     'GUESS 🇦🇷 + nemmii_as + ONDADISKO 🇨🇱')])
        _q10 = marcar_revividos([_fr('semifinales', 'agus🇦🇷+six🇦🇷', 'geoka 🇧🇫+vandu🇨🇦'),
                                 _fr('final', 'agus🇦🇷+six🇦🇷+geoka🇦🇷', 'Molusco 🇨🇻+tam🇻🇪+yinn🇲🇦')])
        _av = marcar_revividos([_fr('cuartos', 'EddyLaSombra 🇱🇷', 'nc🇲🇿+gocho🇲🇿+tenor🇲🇿'),
                                _fr('cuartos', 'Mito🇦🇷 + gocho🇨🇴 + tenor🇻🇪', 'Yinn🇲🇦 + xx🇮🇨 + tam🇻🇪')])
        _q17 = [_fr('semifinales', 'Rizas🇻🇪', 'ezee🇧🇷+pichula🇦🇷'),
                _fr('semifinales', 'gocho🇨🇴+ezee🇦🇷+agus🇦🇷', 'xr 🇧🇼'),
                _fr('final', 'Rizas🇻🇪', 'gocho🇨🇴+ezee🇦🇷+agus🇦🇷')]
        _fq17 = marcar_revividos([dict(f) for f in _q17])
        # 🔴 revisión del 20/11/2026: «Zeta 🇨🇴 ≠ Zeta 🇲🇽» (guía de Dlx, 23/09, parte 5, `no_confundir`) con Zeta de UNA
        # fila de la Lista: el de SR pierde octavos y el de La Copa Underap juega cuartos. El `no_confundir`, de mentira
        # y fijo como lo demás; sin él, la fila única sigue juntándolos (lo de d9a5423b4)
        _PERS[0] = (dict(_PERS[0][0], zeta={'id:535'}), _PERS[0][1] | {'id:535'})
        _zeta = [dict(_fr('octavos', 'ANDY 🇵🇪', 'Zeta 🇨🇴'), servidor='ACAD'),
                 dict(_fr('cuartos', 'Zeta 🇲🇽', 'Bea 🇦🇷'), servidor='ACAD')]
        _dist_antes = E._DISTINTOS[0]
        try:
            E._DISTINTOS[0] = {frozenset(['zeta'])}
            _fzeta = marcar_revividos([dict(f) for f in _zeta])
            E._DISTINTOS[0] = set()
            _fzeta_x = marcar_revividos([dict(f) for f in _zeta])
        finally:
            E._DISTINTOS[0] = _dist_antes
        # la llave de #veredictos (`hallazgo_de_veredicto()`): la GG SANGRERAP 1 como si viniera de #votaciones, con la
        # inscripción «Abraham» de FDS; y el draft que dice sólo el anuncio
        _t521 = _ms_de('2026-10-14T23:00:00+00:00')
        _V521 = {'batallas': [['OCTAVOS', ['Sin límites 🇵🇪', 'Abraham 🇻🇪'], 'Sin límites 🇵🇪', '', []],
                              ['OCTAVOS', ['Abraham 🇭🇳', 'Leyenda.X5 🇦🇷'], 'Abraham 🇭🇳', '', []],
                              ['CUARTOS', ['ChopAntiTrans🇭🇳', 'Abraham 🇭🇳'], 'ChopAntiTrans🇭🇳', '', []],
                              ['FINAL', ['Sin límites 🇵🇪', 'ChopAntiTrans🇭🇳'], 'ChopAntiTrans🇭🇳', '', []]],
                 'canal': 'v', 'id': str((_t521 - 1420070400000) << 22), 'pub': _t521, 'ed': _t521, 'g': _g['FDS']}
        _hv521 = hallazgo_de_veredicto(_V521, {'guild': _g['FDS'], 'servidor': 'FDS', 'fecha': '14/10'},
                                       conocidos=['Abraham'])
        _fv521 = filas_de(_hv521, nombre='GG SANGRERAP 1', fecha='14/10')[0]
        _hgg_p = {'texto': _gg, 'guild': _g['FDS'], 'servidor': 'FDS', 'fecha': '14/10'}
        filas_de(_hgg_p, formato='Pandillas · GG SANGRERAP 1')
        _PERS[0] = ({}, set())
        _fq17x = marcar_revividos([dict(f) for f in _q17])
        _hom_gg = homonimos_de_ronda(_gg, 'FDS')
    finally:
        _POR_BANDERA.pop('d', None)
        _POR_BANDERA.pop('memo', None)
        if _hm_antes[0] is not None:
            _POR_BANDERA['d'] = _hm_antes[0]
        _PERS[0], _INSC[0] = _hm_antes[1], _hm_antes[2]
        _PERS_SV.clear()
        _PERS_SV.update(_hm_antes[3])

    def _notas(fs):
        return ' '.join(f.get('notas') or '' for f in fs)
    _lados = [(f['ronda'], f['ladoA'], f['ladoB']) for f in _fgg]
    casos = [
        ('GG SANGRERAP 1 (#521, FDS, 14/10): «Abraham 🇻🇪» pierde octavos y «Abraham 🇭🇳» gana los suyos; la inscripción '
         '«Abraham» no les borra la bandera y no sale «Revivido: Abraham»',
         'Revivido' not in _notas(_fgg) and ('octavos', 'Sin límites 🇵🇪', 'Abraham 🇻🇪') in _lados
         and ('octavos', 'Abraham 🇭🇳', 'Leyenda.X5 🇦🇷') in _lados and ('cuartos', 'ChopAntiTrans🇭🇳', 'Abraham 🇭🇳') in _lados),
        ('… y como la 🇭🇳 no es de nadie de la Lista, no se elige: se pregunta',
         _hom_gg.get('abraham', {}).get('es') is None and _hgg.get('_homonimos')
         and pregunta_homonimos('GG SANGRERAP 1', 'FDS', '14/10', _hgg['_homonimos'][0]).startswith(
             '«Abraham 🇻🇪» y «Abraham 🇭🇳» pelean en dos batallas de octavos de GG SANGRERAP 1 (FDS, 14/10)')),
        ('… y la pregunta dice lo que se sabe de cada bandera y qué hace cada respuesta (revisión del 20/11: «Está bien '
         'así» y «Hay que revisarlo» no decían quién es cada uno)',
         all(x in pregunta_homonimos('GG SANGRERAP 1', 'FDS', '14/10', _hgg['_homonimos'][0])
             for x in ('«Abraham 🇻🇪» es Abraham, de la Lista', '«Está bien así»: siguen cobrando como uno',
                       '«Hay que revisarlo» y escribe en 📝 NOTA'))),
        ('… también si la llave viene de #veredictos: «Abraham 🇻🇪» y «Abraham 🇭🇳» no pasan a la inscripción «Abraham» '
         '(`hallazgo_de_veredicto()`), y se pregunta igual',
         ('octavos', 'Sin límites 🇵🇪', 'Abraham 🇻🇪') in [(f['ronda'], f['ladoA'], f['ladoB']) for f in _fv521]
         and ('cuartos', 'ChopAntiTrans🇭🇳', 'Abraham 🇭🇳') in [(f['ronda'], f['ladoA'], f['ladoB']) for f in _fv521]
         and bool(_hv521.get('_homonimos'))),
        ('… y en un evento que dice «Pandillas» sólo en el anuncio, `filas_de()` tampoco separa: lo mismo que decide '
         '`marcar_revividos()` con ese formato',
         homonimos_de_ronda(_gg, 'FDS', formato='Pandillas · GG SANGRERAP 1') == {} and not _hgg_p.get('_homonimos')),
        ('«Zeta 🇨🇴 ≠ Zeta 🇲🇽» (guía de Dlx, parte 5): una fila de la Lista, pero declarados dos por la bandera; el que '
         'pierde octavos y el que juega cuartos no son un revivido (sin la declaración, sí)',
         'Revivido' not in _notas(_fzeta) and 'Revivido: Zeta 🇨🇴' in _notas(_fzeta_x)),
        ('MANIJA Y NUEVA ERA VOL.1 (#569, CH, 29/09): «Number 🇺🇾» gana su octavo y pierde los cuartos, y «Number 🇻🇪» —Number '
         'VE— ya no «pasa» con él: su batalla espera en ✅ Decidir',
         [(f['ronda'], f['ladoA'], f['ladoB']) for f in _fmj if 'Number' in f['ladoA'] + f['ladoB']]
         == [('octavos', 'Number 🇺🇾', 'Blitz 🇵🇪'), ('octavos', 'Number 🇺🇾', 'Iguana 🇵🇪'),
             ('cuartos', 'Makma 🇻🇪', 'Number 🇺🇾')]
         and any('Number VE' in d[2] for d in _dmj)),
        ('FAT BATTLES FECHA 6 (#438, ACAD, 09/10): «ZETRYKO 🇨🇴» pierde octavos con Andy y el campeón «ZETRYKO 🇨🇱» no sale '
         'revivido, aunque Zetryko sea una sola fila de la Lista',
         'Revivido' not in _notas(_ffb)
         and ('octavos', 'ANDY 🇵🇪', 'ZETRYKO 🇨🇴') in [(f['ronda'], f['ladoA'], f['ladoB']) for f in _ffb]),
        ('VALHALLA VOL1 (#400, ACAD, 04/10): «JEIXDER 🇦🇷» y «JEIXDER🇵🇪» los firmó la misma cuenta: es uno, y es el revivido '
         'de siempre; en FFA no se separa nunca (Six, #593)',
         'Revivido: Jeixder' in _notas(_fvh) and homonimos_de_ronda(_vh, 'ACAD').get('jeixder', {}).get('es') == 'uno'
         and homonimos_de_ronda(_six, 'FFA') == {} and homonimos_de_ronda(_six, 'CH') != {}),
        ('IDS V.2 (#464, URBF, 12/10): la parte con dos banderas («ONDADISKO 🇨🇱 🇺🇾») no separa: Ondadisko es drafteado',
         'Drafteado: ONDADISKO' in _notas(_ids)),
        ('QCYO RAPEEN 10 (#565, FFA, 03/11) y ALL VALLEY (#609, FFA, 11/11): el lado entero con la misma bandera es la del '
         'equipo: Geoka es drafteado, y gocho y tenor revividos',
         'Drafteado: geoka' in _notas(_q10) and 'Revivido: gocho' in _notas(_av) and 'Revivido: tenor' in _notas(_av)),
        ('QCYO RAPEEN 17 (#647, FFA, 15/11): «ezee🇧🇷» y «ezee🇦🇷» son una sola fila de la Lista (Eze): revivido. Sin la '
         'fila, la bandera sigue separando a quien el sistema no conoce (Dlx, 25/09)',
         'Revivido: ezee' in _notas(_fq17) and 'Revivido: ezee' not in _notas(_fq17x)),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 LA INSCRIPCIÓN COMO CANDIDATO (19/11/2026): sin la mención que no es el nombre, con la que es un integrante, y
    # sin el «+» de «me anoto». Son inscripciones reales de `anuncios.json`, en su orden (la más nueva primero)
    print('\n  la inscripción, como candidato de la canonización')
    _liz = '<@1469704413013737585> Lizzenin 🇦🇷'
    _krv = [candidato_de(t) for t in ('+Kravitz🇨🇷', '<@1555067257376346122>🇪🇸+KRAVITZ🇨🇷')]
    # el lado de cuartos del #628 canonizado con las inscripciones de FFA de esa noche (y la de Jahno solo), partido como
    # lo parte el motor
    import equipos as _EQ
    _eq628 = _EQ.integrantes(E.canonizador([candidato_de(t) for t in (
        'Jahno 🇦🇷', '0223 🇧🇧 y Jahno 🇧🇧', 'Jahno 🇦🇷 + El que pinte')])('0223 🇺🇦 + Jahno 🇺🇦'))
    casos = [
        ('MULTIVERS VIDA O MUERTE (#658, LKR, 12/11): «<@1469…> Lizzenin 🇦🇷», que anotó otra cuenta, es «Lizzenin 🇦🇷»; '
         'la semifinal no la cobra «1469704413013737585 Lizzenin 🇦🇷»',
         candidato_de(_liz) == 'Lizzenin 🇦🇷' and E.canonizador([candidato_de(_liz)])('Lizzenin 🇦🇷') == 'Lizzenin 🇦🇷'),
        ('JKWODJAKB V.1 (#595, FFA, 09/11): la mención que es un integrante se queda —«<@1555…>🇪🇸+KRAVITZ🇨🇷» es Zaik + '
         'Kravitz— y el «+» de «+Kravitz🇨🇷» se va: el Kravitz que jugó solo es «Kravitz🇨🇷», no la pareja ni un lado cortado',
         _krv[1] == '<@1555067257376346122>🇪🇸+KRAVITZ🇨🇷' and E.canonizador(_krv)('Kravitz 🇨🇺') == 'Kravitz🇨🇷'),
        ('… y la pareja escrita con «+» o con banderas sigue siendo una pareja',
         candidato_de('Zaik 🇪🇸  + Kravitz 🇨🇷') == 'Zaik 🇪🇸  + Kravitz 🇨🇷'
         and candidato_de('27 🇺🇸 Piyi 🇲🇽') == '27 🇺🇸 + Piyi 🇲🇽'),
        ('TORNEO CLANDESTINO V.2 (#628, FFA, 12/11): «0223 🇧🇧 y Jahno 🇧🇧» es 0223 + Jahno —el «y» se va y no cobra '
         'cuartos «y Jahno»—, y los otros conectores también («x», «ft», «-»); «yinn» y «xx» no son conectores',
         _eq628[0] == ['0223 🇧🇧', 'Jahno 🇧🇧']
         and candidato_de('Yinn🇲🇦 ft xx🇮🇨 y tam🇻🇪') == 'Yinn🇲🇦 + xx🇮🇨 + tam🇻🇪'
         and candidato_de('Luz 🇨🇱 X GARXZII') == 'Luz 🇨🇱 + GARXZII'
         and candidato_de('okam🇨🇷 -sosa🇺🇾') == 'okam🇨🇷 + sosa🇺🇾'
         and candidato_de('yinn 🇨🇦 - mezu 🇨🇦') == 'yinn 🇨🇦 + mezu 🇨🇦'
         and candidato_de('Oasis🇨🇱 & Rizas🇻🇪') == 'Oasis🇨🇱 & Rizas🇻🇪'),
        ('… y la mención después del «y» es el otro de la pareja (FFA, 25/10): «Akkamarru🇪🇸 y <@1385…>» no queda '
         '«Akkamarru🇪🇸 + y»; la mención se queda y el canonizador no se la da a un lado que no la trae',
         candidato_de('Akkamarru🇪🇸 y <@1385452830684614697>') == 'Akkamarru🇪🇸 + <@1385452830684614697>'
         and candidato_de('<@1525996330042921081>  yooooo DarnBless 🇨🇴') == 'yooooo DarnBless 🇨🇴'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔤 LA GRAFÍA CORTA O CON UNA LETRA CAMBIADA (auditoría del 19/11/2026, punto 20). Las inscripciones son filas reales
    # de `inscritos_hist.json` (mensaje, servidor, cuenta, nombre, bandera) y las horas, las de cada llave en Discord. La
    # Lista y los AKAs, los de verdad: Player, Soulb, Oasis, Over y Mc Glock con su cuenta
    print('\n  la grafía corta o con una letra cambiada, contra lo de ESE servidor y ESE evento')
    _f1 = lambda a, b, g, n='': {'evento': 'EV', 'servidor': 'X', 'fecha': '', 'ronda': 'cuartos',  # noqa: E731
                                 'ladoA': a, 'ladoB': b, 'ganador': g, 'notas': n}
    _l659 = [{'cuando': '2026-11-18T02:50:43+00:00'}]
    _h659 = [['1572428007501602857', 'LKR', '817387658656874536', 'player', 've'],
             ['1572441060200947743', 'LKR', '817387658656874536', 'lancerlirical', 've']]
    _p659 = {E.norm(x) for x in ('Nc-Nacho', 'LANCER L🇻🇪', 'MaYeuTyK', 'Vilca', 'Soulb', 'Papo', 'Puppy', 'NACHO SRK')}
    _g659 = lambda mapa, hist, pl=_p659: grafias_del_evento(  # noqa: E731
        [_f1('Nc-Nacho', 'LANCER L🇻🇪', 'Nc-Nacho')], 'LKR', _l659, pl, hist=hist, mapa=mapa, decididos={})
    _lkr = {'LKR': {'lancer': 'Player'}}
    _chop = ('✅ 🦹🏻‍♂️🧟‍♂️CHOP COMPE CEO V.3 👻🎃\n \n[OCTAVOS DE FINAL]\n \n[ OJITOS ] 🆚  [LVEL ]\n'
             '[SIMON ] 🆚  [ LAMBO]\n[  YOR] 🆚  [AGUSTIN  ]\n[ JUKAN ] 🆚  [ GAL MC]\n[COLESITO ] 🆚  [ NC ]\n'
             '[ CHAMAKO] 🆚  [INGE ]\n[ LETRAS] 🆚  [ LEWITO  ]\n[ Luciano] 🆚  [ Tam] \n \n[CUARTOS DE FINAL]\n \n'
             '➡️  [SOUL B ] 🆚  [COLESITI ]\n➡️  [ Lambo]🆚 [ELINGE ]\n➡️  [ YOR ] 🆚  [ LETRAS]\n➡️  [yukan ] 🆚  [TAM ]\n')
    _l648 = [{'cuando': '2026-11-16T02:04:55+00:00'}]
    _h648 = [['1571706996900499549', 'CH', '645308964141137952', 'ojitosmelancolicos', 'cl']]
    _q648 = lambda hist: quien_con_grafias(personas('CH'), 'CH', _l648, hist=hist)  # noqa: E731
    _oct = lambda q: [b[2] for b in E.resolver(_chop, quien=q) if b[0] == 'OCTAVOS' and 'LVEL' in b[1]]  # noqa: E731
    # la cuenta de Ortiz anotó «Motera» en URBF (14/10): Motera es otra persona de la Lista, con su cuenta
    _ort = [['1560045852079427649', 'URBF', '554307478326738946', 'motera', '']]
    _l_ort = [{'cuando': _iso_de((1560045852079427649 >> 22) + 1420070400000 + 600000)}]
    # la PRADERAP VOL.1 (#479, ACAD, 16/10) recortada, por `filas_de()` entera: con `inscritos_hist.json` de verdad
    _h479 = {'texto': '# PRADERAP VOL.1\n••• 🌎 OCTAVOS 🌎 ••• \n[Panchok 🇨🇱] VS [Mr Still Billin 🇧🇻] \n'
                      '[VECA 🇧🇱] VS [Vandu 🇨🇴]\n ••• 🔥 CUARTOS 🔥 ••• \n[Panchok 🇨🇱] VS [VECA 🇧🇱] \n',
             'guild': '765045834647339038', 'servidor': 'ACAD', 'cuando': '2026-10-16T20:31:59+00:00',
             'msg_id': '1560752190266548245'}
    _semi629 = [_f1('Leyenda + monet', 'Park ji sunk🇰🇷  + Chuwin🇪🇸', 'Leyenda + monet', 'ganador según #veredictos')]
    _l629 = [{'cuando': '2026-11-13T17:33:49+00:00'}]
    _h629 = [['1570850848764854353', 'ACAD', '979878316846768139', 'parkjisung', 'kr']]
    _ins629 = ['Park-Ji Sung🇰🇷', 'Park-Ji Sung🇰🇷 + Sebita🇱🇷', 'Chuwin 🇪🇸']
    # 🔴 REVISIÓN DEL 20/11/2026: lo que el sistema sabe de cada nombre por las inscripciones de `anuncios.json`
    # (`_inscripciones_solas()`) va de mentira y fijo, para que la prueba no cambie cuando algo se cae de la ventana;
    # las inscripciones de cada evento son filas reales de `inscritos_hist.json`, y los dueños de las cuentas, los de
    # verdad de la Lista (Terry, Filozico, Hedorah, Player, Mc Glock, Prodigy, Soulb, Over)
    # 🪪 Y SIN LOS AKAs QUE LLEGARON DESPUÉS (01/12/2026, al juntar las seis ramas sobre el main de hoy): «ojitos» ya es
    # Soulb en `datos/akas.json` y «Park ji sunk» es Oasis (Dlx, 21/11). Con el alias, los dos ya son alguien y la regla
    # de la grafía no se mira —el resultado es el mismo: cobran Soulb y Oasis—. Estos casos prueban la regla, así que
    # los dos nombres van como el día del evento: sin dueño
    _sin_aka = {'ojitos', 'parkjisunk', 'larrix'}     # («larrix», de Filozico en los AKAs desde el 09/12)
    _pers_antes, _epers_antes = _PERS[0], E._PERSONAS[0]
    _ib, _lb = _personas_base()
    _PERS[0] = ({k: v for k, v in _ib.items() if k not in _sin_aka}, _lb)
    E._PERSONAS[0] = set(E._personas()) - _sin_aka
    _sv_antes, _nt_antes = dict(_PERS_SV), _NO_TOCAR[0]
    try:
        _PERS_SV.update({'LKR': {}, 'URBF': {}, 'FFA': {}, 'CH': {}})
        _NO_TOCAR[0] = ({'losduenosdetuburra'}, set())
        # (a) TORNEOS (#620, LKR, 05/11): «LARIX🇦🇷» y la inscripción «larrix» de Terry, 1:44 AM, la única hasta ahí
        _l620 = [{'cuando': '2026-11-06T03:25:32+00:00'}]
        _h620 = [['1568078643769376771', 'LKR', '1562656457034440835', 'larrix', 'ar']]
        _q620_terry = quien_con_grafias(personas('LKR'), 'LKR', _l620, hist=_h620)('LARIX🇦🇷')
        _PERS_SV['LKR'] = {'larrix': {'id:1498441174728577025'}}     # para el sistema, «larrix» es Filozico
        _q620 = quien_con_grafias(personas('LKR'), 'LKR', _l620, hist=_h620)('LARIX🇦🇷')
        _g620 = grafias_del_evento([_f1('LARIX🇦🇷', 'Kravitz', 'LARIX🇦🇷')], 'LKR', _l620, {'larix', 'kravitz'},
                                   hist=_h620, mapa={}, decididos={})[0][0]['ladoA']
        _PERS_SV['LKR'] = {}
        # (b) la (sin titulo) de LKR del 16/11 (#654): «Nitroo🇨🇱» y la inscripción «nitro» de Hedorah, 12:46 AM; la
        # cuenta de TøKīØ ya había anotado «nitro» el 06/11
        _l654 = [{'cuando': '2026-11-17T01:03:04+00:00'}]
        _hed = ['1572050347743125566', 'LKR', '1168982381156388998', 'nitro', 'cl']
        _tok = ['1568105101850050561', 'LKR', '1249980492951060561', 'nitro', 'cl']
        _q654_solo = quien_con_grafias(personas('LKR'), 'LKR', _l654, hist=[_hed])('Nitroo🇨🇱')
        _q654 = quien_con_grafias(personas('LKR'), 'LKR', _l654, hist=[_tok, _hed])('Nitroo🇨🇱')
        # (c) COMPE DEL VACILE 1 (#368, URBF, 28/09): la cuenta de Player anotó «Steven» 18 minutos antes de la llave
        _l368 = [{'cuando': '2026-09-28T18:48:58+00:00'}]
        _h368 = [['1554198759163039826', 'URBF', '817387658656874536', 'steven', 'co']]
        _g368 = lambda: grafias_del_evento([_f1('Stevenn🇨🇴', 'Nobu', 'Stevenn🇨🇴')], 'URBF', _l368,  # noqa: E731
                                           {'stevenn', 'nobu'}, hist=_h368, mapa={}, decididos={})[0][0]['ladoA']
        _s368 = _g368()
        _PERS_SV['URBF'] = {'steven': {'id:817387658656874536'}}      # como si su cuenta sólo se anotara «Steven»
        _s368_si = _g368()
        _PERS_SV['URBF'] = {}
        # la (sin titulo) de LKR del 10/11: «Lobo Estepario» de Mc Glock, que en LKR anotó también «Kodigo 🇦🇷»
        _lobo = grafias_del_evento([_f1('LOBO E.🇲🇽', 'Fat N🇨🇴', 'LOBO E.🇲🇽')], 'LKR',
                                   [{'cuando': '2026-11-11T02:49:29+00:00'}], {'loboe', 'fatn'}, decididos={}, mapa={},
                                   hist=[['1569905092109533185', 'LKR', '1520281483309224017', 'loboestepario', 'mx']]
                                   )[0][0]['ganador']
        # el troll en lo inscripto: «Los dueños de tu burra» (no_rankear), de la cuenta de Prodigy en la #405 (FFA, 05/10)
        _l405 = [{'cuando': '2026-10-05T20:40:00+00:00'}]
        _h405 = [['1556764437233537105', 'FFA', '748841088676003932', 'losduenosdetuburra', '']]
        _burra = quien_con_grafias(personas('FFA'), 'FFA', _l405, hist=_h405)('LOS DUEÑOS DE TU BURR')
        _NO_TOCAR[0] = (set(), set())
        _burra_si = quien_con_grafias(personas('FFA'), 'FFA', _l405, hist=_h405)('LOS DUEÑOS DE TU BURR')
        _NO_TOCAR[0] = ({'losduenosdetuburra'}, set())
        # lo que Dlx decide para ESE evento, y el nombre exacto de la inscripción (#648)
        _q648_dec = quien_con_grafias(personas('CH'), 'CH', _l648, hist=_h648, decididos={'ojitos': 'Lvel'})('OJITOS')
        _q648_exacto = quien_con_grafias(personas('CH'), 'CH', _l648, hist=_h648)('Ojitos melancólicos 🇨🇱')
        # por `filas_de()` entera: la CHOP COMPE (#648) y la semi de la #629 recortada, con sus inscripciones de verdad
        _f648 = filas_de({'texto': _chop, 'guild': '1074328197400887388', 'servidor': 'CH',
                          'cuando': '2026-11-16T02:04:55+00:00'}, hist=_h648)[0]
        # … y si Dlx hubiera dicho de quién es «OJITOS» en ESE evento, `filas_de()` no lo une por la progresión
        import decidir as _DEC
        _qe_antes = _DEC.quien_en_evento
        try:
            _DEC.quien_en_evento = lambda ev, sv, fe: {'ojitos': 'Lvel'} if sv == 'CH' else {}
            _f648_dec = filas_de({'texto': _chop, 'guild': '1074328197400887388', 'servidor': 'CH',
                                  'cuando': '2026-11-16T02:04:55+00:00'}, hist=_h648)[0]
        finally:
            _DEC.quien_en_evento = _qe_antes
        _t629 = ('# PANDILLAS DE RAP VOL.1\n`[ SEMIFINALES ]`\n⌞Leyenda + monet⌝ 🆚 ⌞Park ji sunk🇰🇷 + Chuwin🇪🇸⌝\n'
                 '`[ FINAL ]`\n⌞Leyenda + monet⌝ 🆚 ⌞Zanti + Keider⌝\n')
        _f629 = filas_de({'texto': _t629, 'guild': '765045834647339038', 'servidor': 'ACAD',
                          'cuando': '2026-11-13T17:33:49+00:00'}, conocidos=_ins629, hist=_h629)[0]
        # y las filas que suma ✅ Decidir (`_con_grafias_de_grupo()`): la de la #479, con la inscripción de Over
        _g479 = _con_grafias_de_grupo([_f1('Panchok 🇨🇱', 'Mr Still Billin 🇧🇻', 'Panchok 🇨🇱', 'ganador: ✅ Decidir')],
                                      'ACAD', {'llaves': [dict(_h479)], 'plantel': {'panchok', 'mrstillbillin'}},
                                      hist=[['1560741110752481392', 'ACAD', '794200141023412244', 'mrstillballin', 'no']])
    finally:
        _PERS_SV.clear()
        _PERS_SV.update(_sv_antes)
        _NO_TOCAR[0] = _nt_antes
    casos = [
        ('#659 (LKR, 17/11): «LANCER L🇻🇪» es Player —el alias de LKR «Lancer» (Dlx, 17/11) con una letra de más, y la '
         'cuenta de Player anotada para el evento—; no cobra los 2.000 alguien que no existe',
         _g659(_lkr, _h659)[0][0]['ladoB'] == 'Player' and _g659(_lkr, _h659)[1][0][1] == 'Player'),
        ('… sin el alias no: la cuenta de Player anotó dos nombres esa noche («player» y «Lancer lirical»), y una que '
         'anota dos no dice quién es quién',
         _g659({}, _h659)[0][0]['ladoB'] == 'LANCER L🇻🇪'),
        ('… ni si Player no se anotó para ESTE evento, ni si juega en la llave con otro nombre: la segunda prueba',
         _g659(_lkr, [])[0][0]['ladoB'] == 'LANCER L🇻🇪'
         and _g659(_lkr, _h659, _p659 | {'player'})[0][0]['ladoB'] == 'LANCER L🇻🇪'),
        ('CHOP COMPE CEO V.3 (#648, CH, 15/11): «OJITOS» es Soulb —su cuenta se anotó «Ojitos melancólicos» dos minutos '
         'antes— y pasa como «SOUL B», que entraba de walk-in: Lvel cobra sus octavos',
         _q648(_h648)('OJITOS') == frozenset({'id:645308964141137952'}) and _oct(_q648(_h648)) == ['SOUL B']
         and _oct(personas('CH')) == [None]),
        ('… pero no si esa cuenta anotó otro nombre para el evento (la de Soulb anota a Abel en LKR), ni contra la '
         'inscripción de OTRA persona de la Lista: «Motera», de la cuenta de Ortiz, no hace de Ortiz a un «MOTER»',
         not _q648(_h648 + [['1571706996900499550', 'CH', '645308964141137952', 'abel', 'ar']])('OJITOS')
         and _oct(_q648(_h648 + [['1571706996900499550', 'CH', '645308964141137952', 'abel', 'ar']])) == [None]
         and not quien_con_grafias(personas('URBF'), 'URBF', _l_ort, hist=_ort)('MOTER')),
        ('PRADERAP VOL.1 (#479, ACAD, 16/10): «Mr Still Billin 🇧🇻» es Over (su cuenta se anotó «mr still ballin» 44 '
         'minutos antes, y «Mr Still Ballin» ya es Over en los AKAs)',
         grafias_del_evento([_f1('Panchok 🇨🇱', 'Mr Still Billin 🇧🇻', 'Panchok 🇨🇱')], 'ACAD',
                            [{'cuando': '2026-10-16T20:31:59+00:00'}], {'panchok', 'mrstillbillin'}, decididos={},
                            hist=[['1560741110752481392', 'ACAD', '794200141023412244', 'mrstillballin', 'no']],
                            mapa={})[0][0]['ladoB'] == 'Over'),
        ('… pero la (sin titulo) de LKR del 10/11: «LOBO E.🇲🇽» ya NO es Mc Glock por «Lobo Estepario» (revisión del 20/11): '
         'su cuenta anotó también «Kodigo» en LKR, el sistema no le da ese nombre, y vuelve a ✅ Decidir',
         _lobo == 'LOBO E.🇲🇽'),
        ('(a) TORNEOS (#620, LKR, 05/11): «LARIX🇦🇷» no es Terry —anotó «larrix» una vez— si para el sistema «larrix» es '
         'Filozico; sin eso, sí lo sería',
         not _q620 and _g620 == 'LARIX🇦🇷' and _q620_terry == frozenset({'id:1562656457034440835'})),
        ('(b) la (sin titulo) de LKR del 16/11 (#654): «Nitroo🇨🇱» no es Hedorah si «nitro» lo anotaron dos cuentas hasta el '
         'evento (la de TøKīØ, el 06/11); con la de Hedorah sola, sí',
         not _q654 and _q654_solo == frozenset({'id:1168982381156388998'})),
        ('(c) COMPE DEL VACILE 1 (#368, URBF, 28/09): «Stevenn🇨🇴» no es Player porque su cuenta anotó «Steven» una vez: '
         'una inscripción suelta con otro nombre es alguien anotando a un amigo (`decidir.dos_nombres()`); sólo si el '
         'sistema ya le diera «Steven» a Player',
         _s368 == 'Stevenn🇨🇴' and _s368_si == 'Player'),
        ('el troll también en lo inscripto: «LOS DUEÑOS DE TU BURR» no pasa a Prodigy por «Los dueños de tu burra», que '
         'Dlx marcó como troll (#405, FFA, 05/10)',
         not _burra and _burra_si == frozenset({'id:748841088676003932'})),
        ('#648: lo que Dlx decide para ESE evento manda —con «OJITOS» decidido, la progresión no lo une, tampoco por '
         '`filas_de()`—; y el nombre exacto de la inscripción no se une por la progresión (Santiki y Scot, #591)',
         not _q648_dec and not _q648_exacto
         and not any(f['ronda'] == 'octavos' and E.norm(f['ladoB']) == 'lvel' for f in _f648_dec)),
        ('por `filas_de()` entera, con sus inscripciones: en la CHOP COMPE (#648) Lvel cobra su octavo contra SOUL B, y en '
         'la semi de la #629 «Park ji sunk🇰🇷» es «Park-Ji Sung🇰🇷»',
         any(f['ronda'] == 'octavos' and E.norm(f['ganador']) == E.norm('SOUL B') and E.norm(f['ladoB']) == 'lvel' for f in _f648)
         and any('Park-Ji Sung🇰🇷' in f['ladoB'] and 'Chuwin' in f['ladoB'] and 'sunk' not in f['ladoB']
                 for f in _f629 if f['ronda'] == 'semifinales')),
        ('… y las filas que suma ✅ Decidir pasan por lo mismo (`_con_grafias_de_grupo()`): «Mr Still Billin 🇧🇻» es Over',
         _g479[0]['ladoB'] == 'Over'),
        ('… y por `filas_de()`, en la misma corrida y siempre: el nombre que la grafía ya une para la progresión se cambia '
         'igual en la fila (si no, lo cambiaba `main()` sólo si antes había habido una batalla decidida)',
         # ⚠️ 01/12/2026: con las inscripciones de hoy, la llave toma «mr still ballin 🇳🇴» —la que su cuenta anotó, que ya
         # es Over en los AKAs— y no «Over»: lo que se prueba es que «Mr Still Billin 🇧🇻» no quede como alguien que no existe
         [f['ladoA'] for f in filas_de(dict(_h479))[0]][:1] == ['Panchok 🇨🇱']
         and personas('ACAD')(filas_de(dict(_h479))[0][0]['ladoB']) == personas('ACAD')('Over') != frozenset()),
        ('el corto es el de la llave: «Prosu velatz player erian 7» (DENME MODERADOR LPM, URBF, 28/09) no es Prosu; y 3 o '
         '4 letras a una de otra no es un tipeo: 123/223 (Six), PRV/prr, KUN/kur, tkl/ckl, VECA/vela, MANU/danu',
         grafia_cerca('ojitos', 'ojitosmelancolicos') == 'prefijo' and grafia_cerca('lancerl', 'lancer') == 'una letra'
         and grafia_cerca('parkjisunk', 'parkjisung') == 'una letra'
         and grafia_cerca('prosuvelatzplayererian7', 'prosu') is None
         # «park» no agarra a «Park Sung-jong» (YOUNG VLAD), ni «Park ji sunk» tampoco
         and grafia_cerca('park', 'parksungjong') is None and grafia_cerca('parkjisunk', 'parksungjong') is None
         and not any(grafia_cerca(a, b) for a, b in (('123', '223'), ('prv', 'prr'), ('kun', 'kur'), ('tkl', 'ckl'),
                                                     ('veca', 'vela'), ('manu', 'danu')))),
        ('… y METRA o ANDER, a una letra de «letra» y de «jander», no son nadie: esos alias son de `akas.json`, no de ESE '
         'servidor ni de una inscripción del evento',
         grafias_del_evento([_f1('METRA', 'Xx', 'METRA'), _f1('ANDER', 'Yy', 'ANDER')], 'FFA',
                            [{'cuando': '2026-10-20T02:00:00+00:00'}], {'metra', 'ander', 'xx', 'yy'}, hist=[], mapa={},
                            decididos={})[1] == []),
        ('PANDILLAS DE RAP VOL.1 (#629, ACAD, 13/11): en la semi «Park ji sunk🇰🇷 + Chuwin🇪🇸» pasa a «Park-Ji Sung🇰🇷» '
         '—la inscripción de la cuenta de Oasis, 13 minutos antes—, integrante por integrante, y Chuwin se queda como está',
         con_integrantes([dict(x) for x in _semi629], 'ACAD', _l629, conocidos=_ins629, hist=_h629)[0]['ladoB']
         == 'Park-Ji Sung🇰🇷  + Chuwin🇪🇸'),
        ('… pero sólo contra las inscripciones de ESTE evento: sin la de Oasis en la ventana, se queda (en la 2v2 1, #621 '
         'de FDS, «Habraham 🇭🇳» pasaba a un «Abraham» de otro día)',
         con_integrantes([dict(x) for x in _semi629], 'ACAD', _l629, conocidos=_ins629, hist=[])[0]['ladoB']
         == 'Park ji sunk🇰🇷  + Chuwin🇪🇸'),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🪪 MANDA LA CUENTA QUE SE ANOTÓ A ESE EVENTO (02/01/2027): `de_la_cuenta()`. La Lista de acá es de juguete —la misma gente con
    # cuentas cortas—, para que un cambio de nombre o de país de hoy no mueva la prueba
    print('\n  quién es cada uno, por la cuenta que se anotó a ese evento')
    _gC = {'1': ('Agus', 'ar', 'agus agustin'), '2': ('AGUSTÍN51K', 'cl', 'agustin51k'), '3': ('EIDP', 'uy', 'eidp agustinlareliquia'),
           '4': ('DXG', 'mx', 'dxg'), '5': ('Gian', 'ar', 'gian'), '6': ('Badterne', 'ar', 'badterne gianlamaldad'),
           '7': ('DNK', 'ar', 'dnk cris'), '8': ('CrisZJ', 'pe', 'criszj parkjisung'), '9': ('Agustinho', 'ar', 'agustinho')}
    _ixC = collections.defaultdict(set)
    for _d, (_nm, _cc, _ks) in _gC.items():
        for _k in _ks.split():
            _ixC[_k].add('id:' + _d)
    _bC = (_ixC, {'id:' + d for d in _gC}, {'id:' + d: g[0] for d, g in _gC.items()}, {'id:' + d: g[1] for d, g in _gC.items()})
    _t0C = 1798840000000
    _idC = lambda m: str((_t0C + m * 60000 - 1420070400000) << 22)  # noqa: E731
    _anC = lambda *xs: [[_idC(m), 'URBF', d, n, b] for m, d, n, b in xs]  # noqa: E731

    def _cta(texto, anotados, hasta=0, **k):
        ll = [{'cuando': _iso_de(_t0C), 'editado': _iso_de(_t0C + hasta * 60000), 'texto': texto}]
        k.setdefault('mapa', {'URBF': {'agustin': 'AGUSTÍN51K'}})
        return de_la_cuenta(ll, 'URBF', hist=_anC(*anotados), quien=lambda n: frozenset(_ixC.get(E.norm(n)) or ()), base=_bC, **k)
    _reliq, _agus, _chile = (-15, '3', 'agustinlareliquia', 'uy'), (-20, '1', 'agus', 'ar'), (-30, '2', 'agustin', 'cl')
    _t873 = 'CUARTOS\nAGUSTIN🇺🇾 🆚 ZZUNO\nZZDOS 🆚 ZZTRES\nSEMIS\nAGUSTIN🇺🇾 🆚 ZZDOS'
    _t872 = 'OCTAVOS\nAGUSTIN🇨🇱 🆚 ZZUNO\nZZDOS 🆚 AGUSTIN🇺🇾\nCUARTOS\nZZUNO 🆚 ZZDOS'
    _t838 = ('OCTAVOS\nZZUNO 🆚 agustin la reliquia\nagus 🆚 ZZDOS\nGianLaMaldad 🆚 ZZTRES\nCUARTOS\nZZTRES 🆚 AGUSTIN\nAGUS 🆚 ZZCUATRO\n'
             'ZZCINCO 🆚 GIAN')
    _c873, _c872 = _cta(_t873, [_reliq]), _cta(_t872, [_reliq, _chile])
    _c838 = _cta(_t838, [_reliq, _agus, (-12, '6', 'gianlamaldad', 'ca')], mapa={})
    _f873 = [dict(x, servidor='URBF') for x in filas_de(
        {'texto': _t873, 'guild': '1467763447117778989', 'servidor': 'URBF', 'cuando': _iso_de(_t0C)}, nombre='ZZ DE PRUEBA',
        fecha='01/01', hist=[], conocidos=['agustin 🇨🇱'], cuenta=_c873)[0]]
    _f873b = otro_en_servidor([dict(x) for x in _f873], 'URBF', mapa={'URBF': {'agustin': 'AGUSTÍN51K'}}, cuenta=_c873)
    _f872 = otro_en_servidor([_f1('AGUSTIN🇨🇱', 'ZZUNO', 'ZZUNO'), _f1('ZZDOS', 'AGUSTIN🇺🇾', 'ZZDOS', 'Revivido: AGUSTIN🇺🇾')], 'URBF',
                             mapa={'URBF': {'agustin': 'AGUSTÍN51K'}}, cuenta=_c872)
    casos = [
        ('#873 (URBF, 01/01/2027): «AGUSTIN🇺🇾» es EIDP —su cuenta se anotó «Agustín la reliquia 🇺🇾»— y no el AGUSTÍN51K de la regla '
         'del servidor, que no se anotó', dict(_c873) == {('agustin', 'uy'): ('id:3', 'EIDP')}),
        ('… y llega así hasta las filas, aunque otro haya escrito la inscripción «agustin 🇨🇱» (la #874): no pierde la bandera',
         bool(_f873) and {x['ladoA'] for x in _f873b} | {x['ladoB'] for x in _f873b} >= {'EIDP'}
         and not any('GUST' in str(x[k]).upper() for x in _f873b for k in ('ladoA', 'ladoB', 'ganador'))),
        ('#872: los dos en octavos, cada uno con su bandera y su inscripción: el chileno sigue siendo AGUSTÍN51K, el uruguayo EIDP, '
         'también en la nota', dict(_c872) == {('agustin', 'uy'): ('id:3', 'EIDP')} and _c872.separar == {'agustin'}
         and [_f872[0]['ladoA'], _f872[1]['ladoB'], _f872[1]['notas']] == ['AGUSTÍN51K', 'EIDP', 'Revivido: EIDP']),
        ('… y la cuenta de otro que lo anota no dice quién es: con la de DXG sola («agustin 🇨🇱»), nada cambia',
         not _cta(_t872, [(-10, '4', 'agustin', 'cl')])),
        ('#838 (FFA, 27/11): sin bandera, «AGUSTIN» en la misma ronda que «AGUS» no puede ser Agus: es EIDP. «GIAN», con «GianLaMaldad» '
         'en octavos, no se sabe: queda', dict(_c838) == {('agustin', ''): ('id:3', 'EIDP')}),
        ('#442 (DDF, 10/10): «AGUS» no es «Agustín la reliquia» si en la llave también está «AGUSTIN», que se le parece más; y Agus, que '
         'se anotó con la llave ya puesta, cuenta',
         dict(_cta('CUARTOS\nZZUNO 🆚 AGUSTIN\nAGUS 🆚 ZZDOS', [_reliq, (4, '1', 'agus', '')], mapa={})) == {('agustin', ''): ('id:3', 'EIDP')}
         and not _cta('CUARTOS\nZZUNO 🆚 AGUS', [_reliq], mapa={})),
        ('sin bandera y con la persona de siempre también anotada, no se elige; y sin ella, sí (la #707: «Cris» es CrisZJ, no DNK)',
         not _cta('CUARTOS\nZZUNO 🆚 CRIS', [(-9, '8', 'criszj', 'pe'), (-8, '7', 'dnk', 'ar')], mapa={})
         and dict(_cta('CUARTOS\nZZUNO 🆚 CRIS', [(-9, '8', 'criszj', 'pe')], mapa={})) == {('cris', ''): ('id:8', 'CrisZJ')}),
        ('la bandera del de siempre no se le quita por uno que sólo empieza igual («AGUSTIN🇦🇷» con «Agustinho 🇦🇷» anotado)',
         not _cta('CUARTOS\nZZUNO 🆚 AGUSTIN🇦🇷', [(-9, '9', 'agustinho', 'ar')], mapa={})),
        ('un nombre con guion que entero es alguien no se parte: «PARK - JI SUNG🇰🇷» no es un equipo (#431)',
         not _cta('CUARTOS\nPARK - JI SUNG🇰🇷 🆚 ZZUNO', [(-9, '8', 'parkjisung', 'kr')], mapa={})),
        ('ni lo que Dlx decidió para ese evento, ni lo de quien se anotó a otro (cuatro horas antes) o a otro servidor',
         not _cta(_t873, [_reliq], decididos={'agustin'}) and not _cta(_t873, [(-240, '3', 'agustinlareliquia', 'uy')])
         and not de_la_cuenta([{'cuando': _iso_de(_t0C), 'texto': _t873}], 'FFA', hist=_anC(_reliq), mapa={}, base=_bC,
                              quien=lambda n: frozenset(_ixC.get(E.norm(n)) or ()))),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🪪 los AKAs de hoy vuelven (los casos de arriba se evalúan recién en la lista)
    _PERS[0], E._PERSONAS[0] = _pers_antes, _epers_antes

    # 📬 EL BUZÓN EN VEZ DE LA HOJA `Entrada` (etapa 3a, 11/11/2026): lo que deja el lector es lo que lee el procesador,
    # sin duplicar en dos corridas seguidas, y el 5 vidas no pierde sus revanchas. Sin credenciales: anda en CI
    print('\n  el buzón, de ida y vuelta')
    import tempfile
    import procesar_entrada as _PE
    with tempfile.TemporaryDirectory() as _tmp:
        _b = os.path.join(_tmp, 'datos', 'entrada_buzon.json')
        _f1 = {'evento': 'EV', 'servidor': 'FFA', 'fecha': '14/10', 'participantes': 16, 'ronda': 'Octavos',
               'ladoA': 'Teito', 'ladoB': 'Geoka', 'ganador': '', 'notas': 'nadie siguió', 'otra': 'x'}
        _v1 = dict(_f1, ronda='5 vidas', notas='batalla 1', ganador='Teito')
        _v2 = dict(_v1, notas='batalla 2')
        _n1 = _PE.dejar_en_buzon([_f1, _v1, _v2], ruta=_b)
        _n2 = _PE.dejar_en_buzon([dict(_f1, ganador='Geoka'), _v1], ruta=_b)
        _bs, _r = _PE.leer_entrada(ruta=_b)
        _vacio = _PE.vaciar_buzon(ruta=_b)
        casos_b = [
            ('lo que deja el lector, lo lee el procesador: los nueve campos, como texto, y las participantes como número',
             _n1 == 3 and len(_bs) == 3 and _bs[0]['participantes'] == 16 and _bs[0]['ladoA'] == 'Teito'
             and set(_bs[0]) == set(_PE.CAMPOS)),
            ('la misma batalla en la corrida siguiente no se repite (tampoco con el ganador corregido); el 5 vidas guarda '
             'sus dos revanchas', _n2 == 0 and sum(1 for b in _bs if b['ronda'] == '5 vidas') == 2),
            ('vaciarlo lo deja vacío, y vacío no hay nada que procesar',
             _vacio and _PE.leer_entrada(ruta=_b)[0] == []),
        ]
    for que, ok in casos_b:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🏷️ EL TÍTULO QUE NO DICE QUÉ EVENTO ES, también en plural (#620, LKR, 05/11/2026: «TORNEOS»); uno con nombre, no
    ok = all(titulo_vacio(t) for t in ('BRACKET DEL TORNEO', 'TORNEOS', 'torneo', 'Llaves')) \
        and not any(titulo_vacio(t) for t in ('TORNEOS DE LA ACADEMIA', 'TORNEO CLANDESTINO V.2', 'COPA X'))
    mal += not ok
    print('   %s un título como «TORNEOS» no dice qué evento es (#620); «TORNEO CLANDESTINO V.2» sí'
          % ('✅' if ok else '🔴'))
    # 🏷️ LA PLANTILLA SIN LLENAR (punto 36, 19/11/2026), con los cuatro títulos de verdad y lo que los adorna: #470 (FFA,
    # 14/10), #530 (DDF, 26/10), #531 (FFA, 26/10) y #596 (FFA, 05/11); los nombres de sus anuncios, no
    ok = all(titulo_vacio(t) for t in ('__ Inserte Nombre de la Compe __', 'NOMBRE DE LA COMPETENCIA', 'NOMBRE COMPETENCIA',
                                       'DETALLES DEL EVENTO', 'ORDEN DEL CHYPHER', '`[ORDEN DEL CYPHER]`', '__ BRACKET __')) \
        and not any(titulo_vacio(t) for t in ('FREESTYLE LEAGUE', 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6',
                                              'GRISELDA RECORDS VOL. 6', 'NOMBRE DE LA COMPETENCIA: COPA X', 'BRACKET 2'))
    mal += not ok
    print('   %s la plantilla sin llenar tampoco (#470 «__ Inserte Nombre de la Compe __», #596 «ORDEN DEL CHYPHER», #530, '
          '#531), con sus subrayados; «NOMBRE DE LA COMPETENCIA: COPA X», sí dice' % ('✅' if ok else '🔴'))
    # y el nombre de su anuncio, si es de la MISMA cuenta y la llave no está cargada. #596: la llave de las 11:15 AM ET y
    # «LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6», de esa cuenta, a las 11:00. #530: el anuncio de 3 minutos antes es
    # «GRISELDA RECORDS VOL. 6», que con ese número ya es el #511 del 25/10
    _f596 = {'llaves': [{'autor_id': 'K596', 'guild': _ffa, 'msg_id': '1567935310438867005',
                         'cuando': '2026-11-05T16:15:08+00:00'}]}
    _a596 = {'nombre': 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6', 'servidor': 'FFA', 'msg_id': '1567931721117204662',
             'cuando': '2026-11-05T16:00:53', 'horario': '', 'autor_h': huella_autor({'autor_id': 'K596'})}
    _c596 = [{'n': 596, 'sv': 'FFA', 'fecha': '05/11', 'nombre': 'ORDEN DEL CHYPHER',
              'links': ['https://discord.com/channels/%s/1487207377601040516/1567935310438867005' % _ffa]}]
    _ddf = '1469009547971526659'
    _f530 = {'llaves': [{'autor_id': 'K530', 'guild': _ddf, 'msg_id': '1564399046649708647',
                         'cuando': '2026-10-26T22:03:17+00:00'}]}
    _a530 = {'nombre': 'GRISELDA RECORDS VOL. 6', 'servidor': 'DDF', 'msg_id': '1564398230580756483',
             'cuando': '2026-10-26T22:00:03', 'horario': '', 'autor_h': huella_autor({'autor_id': 'K530'})}
    _c511 = [{'n': 511, 'sv': 'DDF', 'fecha': '25/10', 'nombre': 'GRISELDA RECORDS VOL. 6',
              'links': ['https://discord.com/channels/%s/1470097588635176960/1563766194366844972' % _ddf]}]
    casos_p = [
        ('#596: «ORDEN DEL CHYPHER» lleva el nombre de su anuncio, de la misma cuenta',
         nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', _a596, cargadas=[])[0]
         == 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6'),
        ('pero no si el anuncio es de otra cuenta, ni si la llave ya está cargada (#596 lo está: se arregla al mostrarla)',
         nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', dict(_a596, autor_h='otra'), cargadas=[])[0] is None
         and nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', _a596, cargadas=_c596)[0] is None),
        ('ni si ese nombre ya es de otro anuncio ese día, ni si el título dice qué evento es',
         nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', _a596, cargadas=[], de_anuncio={
             ('LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6', 'FFA', '05/11'): '1'})[0] is None
         and nombre_de_plantilla(_f596, 'COPA X', _a596, cargadas=[])[0] is None),
        ('#530: «GRISELDA RECORDS VOL. 6» ya es el #511 (25/10) y no se copia; sin el #511, sí',
         nombre_de_plantilla(_f530, 'NOMBRE DE LA COMPETENCIA', _a530, cargadas=_c511)[0] is None
         and nombre_de_plantilla(_f530, 'NOMBRE DE LA COMPETENCIA', _a530, cargadas=[])[0] == 'GRISELDA RECORDS VOL. 6'),
        # 🔴 un nombre que ya es de un evento cargado ESE MISMO día, con otros links (revisión del 20/11/2026): la
        # identidad quedaría igual a la de aquél y las filas se juntarían
        ('#596: tampoco si «LA SUPERVIVENCIA…» ya es un evento cargado de FFA ese mismo día, con otro mensaje',
         nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', _a596, cargadas=[
             {'n': 900, 'sv': 'FFA', 'fecha': '05/11', 'nombre': 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6',
              'links': ['https://discord.com/channels/%s/1487207377601040516/1567930000000000000' % _ffa]}])[0] is None
         and nombre_de_plantilla(_f596, 'ORDEN DEL CHYPHER', _a596, cargadas=[
             {'n': 900, 'sv': 'FFA', 'fecha': '04/11', 'nombre': 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #5',
              'links': ['https://discord.com/channels/%s/1487207377601040516/1567930000000000000' % _ffa]}])[0]
         == 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6'),
    ]
    # 🔴 Y LO QUE LLAMA `main()` (revisión del 20/11/2026): las dos ramas de la llave CON título, ahora en
    # `nombre_con_titulo()`. La de la cuenta que ya publicó llaves —la que arregla los eventos que vienen— no tenía
    # ningún caso: con `elif False and …` en `main()`, los dos self-checks seguían en verde. El #596 de verdad (FFA,
    # 05/11): la llave 1567935310438867005 de una cuenta conocida y el anuncio 1567931721117204662 de esa cuenta
    _con596 = {huella_autor({'autor_id': 'K596'})}
    _tm, _da = set(), {}
    _g596 = dict(_f596)
    _r596 = nombre_con_titulo(_g596, 'ORDEN DEL CHYPHER', [_a596], _tm, _con596, _da, cargadas=[])
    _tm2 = set()
    _r596c = nombre_con_titulo(dict(_f596), 'ORDEN DEL CHYPHER', [_a596], _tm2, _con596, {}, cargadas=_c596)
    # la cuenta nueva (12/10/2026): «BRACKET DEL TORNEO» lleva el de su anuncio y la ruta queda marcada; con título, lo
    # respalda pero no lo cambia
    _fnew = {'llaves': [dict(_f596['llaves'][0], autor_id='NUEVA')]}
    _anew = dict(_a596, autor_h=huella_autor({'autor_id': 'NUEVA'}))
    _rnew = nombre_con_titulo(_fnew, 'BRACKET DEL TORNEO', [_anew], set(), _con596, {}, cargadas=[])
    _rcopa = nombre_con_titulo(dict(_fnew), 'COPA X', [_anew], set(), _con596, {}, cargadas=[])
    try:
        import inspect as _ins
        _llama = ("nom, inferido, por_hora = nombre_con_titulo(g, nom, anuncios_l, tomados, conocidos, de_anuncio)"
                  in _ins.getsource(main))
    except (OSError, TypeError):
        _llama = False
    casos_p += [
        ('#596 de una cuenta conocida, sin cargar: «LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6», guardado de qué '
         'anuncio es y el anuncio tomado; cargado, queda «ORDEN DEL CHYPHER» y no toma nada',
         _r596[0] == 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6'
         and (_r596[1] or {}).get('anuncio') == '1567931721117204662' and '1567931721117204662' in _tm
         and _da.get(('LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6', 'FFA', '05/11')) == '1567931721117204662'
         and _r596c[0] == 'ORDEN DEL CHYPHER' and _r596c[1] is None and not _tm2),
        ('una cuenta nueva: «BRACKET DEL TORNEO» lleva el de su anuncio; «COPA X» se queda con el suyo, respaldada',
         _rnew[0] == 'LA SUPERVIVENCIA DEL MAS FUERTE la vuelta #6' and _rnew[1] is not None
         and _fnew.get('_ruta') == RUTA_CUENTA_NUEVA and '_ruta' not in _g596
         and _rcopa[0] == 'COPA X' and (_rcopa[1] or {}).get('nombre') == 'COPA X'),
        ('y `main()` la llama%s' % ('' if _llama else ': NO, la rama no corre'), _llama),
    ]
    for que, ok in casos_p:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    return mal


#: 🔎 lo que leyó la última corrida de `main()`: las filas y lo que no entró. Lo lee `herramientas/recalcular_t1.py`
#: para volver a pagar la temporada entera sin escribir nada; el ciclo no lo usa
ULTIMA = {}


def main():
    if '--auto' in sys.argv:
        print('\n══ LLAVE -> `Entrada` ══')
        return 1 if _self_check() else 0

    # 🔒 los textos de las inscripciones viven en R2 (bot/insc_privadas.py); adentro del ciclo ya están abiertos
    import insc_privadas
    insc_privadas.abrir()
    aplicar = '--aplicar' in sys.argv
    # 🏁 LO QUE CONTESTARON LOS ORGANIZADORES CON LOS BOTONES, antes de leer ninguna decisión: entra como una batalla
    # decidida en ✅ Decidir (`bot/finales.py`, 12/10/2026). Sólo de verdad: el simulacro no escribe nada
    if aplicar:
        try:
            import finales as FIN
            FIN.aplicar_respuestas()
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ finales: no pude traer las respuestas (%s)' % str(e)[:80])
        # ⏳ y lo que nadie marcó en 48 h: «Nadie siguió», o la llave entera no cuenta si le falta la mitad o más
        # (Dlx, 11/11/2026). Después de las respuestas: lo que contestaron a último momento cuenta
        try:
            import finales as FIN
            FIN.cerrar_vencidas()
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ finales: no pude cerrar las vencidas (%s)' % str(e)[:80])
    print('\n══ LAS LLAVES DE DISCORD, A `Entrada` ══\n')
    s = E.sesion()
    # 🖼️ los votos que son una imagen, sólo de verdad: ver `escuchar._voto_de_imagen()`
    E.OCR_VOTOS[0] = aplicar
    # 🔴 `E.escuchar` Y NO `E.barrer`: la primera elige la cadencia
    # —dirigida casi siempre, completa una vez por dia— y es lo que hace
    # que este paso entre en un ciclo por hora. Ver `escuchar.conocidos()`.
    # Llamar a `barrer` directo anda igual y cuesta 48 s todas las veces.
    hallazgos, info = E.escuchar(s)
    # 🗑️ los mensajes de llave que trajo esta lectura, todos: lo que no está acá puede ser una llave borrada
    # (`fecha_de_la_borrada()`)
    leidos = {str(h.get('msg_id') or '') for h in hallazgos} - {''}
    # 🤝 las de los servidores que no suman: leídas (y seguidas en vivo), afuera del ranking. Ver `no_suman()`
    hallazgos, sin_sumar = no_suman(hallazgos)
    if sin_sumar:
        print('   🤝 %d llave(s) de servidores que no suman (Tier 2 y 3): se leen, no entran al ranking'
              % len(sin_sumar))
        for h in sin_sumar:
            h['fecha'] = _ddmm(h.get('cuando'))
        try:
            para_ver(de_esta_temporada(sin_sumar)[0], aplicar)
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ las llaves que no suman no se armaron para la página (%s)' % str(e)[:80])
    # las batallas y las llaves de #veredictos de esta lectura, también si vino guardada (`comparar_lector.py`): ver
    # `escuchar.ganador_por_veredicto()` y `llave_de_veredictos_para()`
    E._VER_BATALLAS[0] = info.get('ver_batallas') or E._VER_BATALLAS[0] or []
    # 🔁 con la réplica fundida en su batalla (RANKED 2, #632): `escuchar.vidas()` ya lo hace con lo guardado, y esto
    # cubre la lectura que vino guardada de antes de la regla, que no pasa por ahí. Hacerlo dos veces no cambia nada
    E._VER_LLAVES[0] = [E.sin_replicas_guardadas(x) for x in (info.get('ver_llaves') or E._VER_LLAVES[0] or [])]
    n_ch, n_msg = info['canales'], info['mensajes']
    # 🔑 QUIÉN YA PUBLICÓ UNA LLAVE, con la lista entera —la pre-temporada
    # también cuenta—, antes de filtrar. Ver `llave_de_broma()`.
    conocidos = autores_conocidos(hallazgos)
    # 🔎 las llaves ya cargadas y los organizadores observados, una vez por corrida (`bot/verificar_llaves.py`)
    import verificar_llaves as VL
    _prev_v, _obs_v, ver_llaves, ver_ret = VL.previas(), VL.observados(), {}, []
    try:
        with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as _f:
            anuncios_l = (json.load(_f) or {}).get('anuncios') or []
    except (OSError, ValueError):
        anuncios_l = []
    hallazgos, viejas = de_esta_temporada(hallazgos)
    for h in hallazgos:
        # `escuchar.barrer` devuelve `cuando` en ISO; la hoja usa dd/mm
        h['fecha'] = _ddmm(h.get('cuando'))
    n_v = sum(1 for h in hallazgos if h.get('vidas'))
    print('   barrido %s · %d canal(es) · %d mensaje(s) · %d llave(s)%s'
          % ('completo' if info['completo'] else 'dirigido',
             n_ch, n_msg, len(hallazgos) - n_v,
             ' · %d 5 vidas de #veredictos' % n_v if n_v else ''))
    if info.get('nuevos'):
        print('   🆕 el bot está en un servidor nuevo: %s — por eso el '
              'barrido es completo' % ', '.join(info['nuevos']))
    if viejas:
        print('   %d llave(s) de antes del %s: fuera de la %s'
              % (viejas, TEMP.INICIO[:10], TEMP.ACTUAL.upper()))
    print('')

    grupos = agrupar(hallazgos)
    print('   %d llave(s) -> %d evento(s) distintos\n'
          % (len(hallazgos), len(grupos)))

    # 🔑 LAS LLAVES SIN TÍTULO TOMAN EL NOMBRE DE SU ANUNCIO (Dlx, 03/10/2026): ver `anuncio_de_llave()`. Antes, los
    # anuncios que ya tienen su llave —por el nombre, o porque una corrida anterior se lo dio a otra—: dos llaves no
    # se llevan el mismo.
    import llaves_web as LW
    guardados, nombres_nuevos, sin_titulo = _nombres_guardados(), {}, []
    formatos_viejos, formatos_nuevos = _formatos_guardados(), {}
    # 🗑️ LA LLAVE QUE SE BORRÓ Y SE VOLVIÓ A PUBLICAR TIENE LA FECHA DE LA PRIMERA (20/11/2026, RANKED 1 de FDS, #627):
    # ver `fecha_de_la_borrada()`. Antes que lo demás, que ya pregunta la fecha: los anuncios de ese día y los choques
    # ⚠️ Con lo ya reconocido y guardado en `NOMBRES` (`borradas`), que no vence: ver `publicaciones_conocidas()`
    borradas, borradas_g, borradas_nuevas = [], _borradas_guardadas(), {}
    try:
        _conocidas = publicaciones_conocidas(E._VER_LLAVES[0], E.releer_pendientes(), borradas_g)
        borradas = marcar_borradas(grupos, _conocidas, leidos, guardados)
        borradas_nuevas = borradas_a_guardar(grupos, borradas_g)
    except Exception as e:                               # noqa: BLE001
        for g in grupos:
            g.pop('_borrada', None)
        borradas, borradas_nuevas = [], {}
        print('   ⚠️ no pude buscar las llaves borradas (%s): cada una con la fecha de su mensaje, como siempre'
              % str(e)[:80])
    if borradas:
        print('   -- una llave que esta lectura ya no trae y se volvió a publicar: la fecha es la de la primera --')
        for _n_b, _sv_b, _f_b, _b in borradas:
            print('     %s · %s · %s -> %s  %s' % (_n_b, _sv_b, _f_b, _b['fecha'], _b['por']))
        print('')
    tomados = {str(x.get('anuncio') or '') for x in guardados.values()}
    # 🔴 Y DE QUÉ ANUNCIO ES CADA NOMBRE YA GUARDADO: `(nombre, servidor, fecha) -> anuncio`. Ver «dos anuncios con el
    # mismo nombre el mismo día», abajo
    de_anuncio = {}
    for g in grupos:
        _y = next((guardados[str(h.get('msg_id'))] for h in g['llaves'] if str(h.get('msg_id') or '') in guardados), None)
        if _y and _y.get('anuncio'):
            de_anuncio.setdefault((_y.get('nombre') or '', _y.get('sv') or '', fecha_de(g)), str(_y['anuncio']))
    for g in grupos:
        if not g['llaves'] or nombre_de(g) == '(sin titulo)':
            continue
        try:
            _d = datetime.date.fromisoformat(LW.fecha_iso(fecha_de(g)))
        except ValueError:
            continue
        _a = LW.anuncio_de(nombre_de(g), codigo_servidor(g['llaves'][0].get('guild'))[0], _d, anuncios_l)
        if _a:
            tomados.add(str(_a.get('msg_id') or ''))
    _por_id = {str(a.get('msg_id') or ''): a for a in anuncios_l}
    # 🔴 DOS EVENTOS CON EL MISMO TÍTULO EL MISMO DÍA (18/11/2026, las tres IRLANDA FREESTYLE del #533): cada uno con su
    # nombre, antes del bucle porque se decide mirando a todos los del día. Ver `choques_de_titulo()`. Sus anuncios ya
    # tienen dueño: ni una llave sin título se los lleva, ni otra con el mismo nombre de otro anuncio se les junta
    choques = choques_de_titulo(grupos, guardados, anuncios_l)
    for g in grupos:
        _c = g.get('_choque') or g.get('_choque_queda')
        if _c and _c.get('anuncio'):
            tomados.add(_c['anuncio'])
            de_anuncio.setdefault((_c['nombre'], _c['sv'], fecha_de(g)), _c['anuncio'])
    if choques:
        print('   -- dos eventos con el mismo título el mismo día: cada uno con su nombre --')
        for _antes, _nuevo, _sv_c, _fec_c, _por_c in choques:
            print('     %s · %s  %s' % (_sv_c, _fec_c, _por_c))
        print('')
    # 🔴 Y DOS LLAVES «(SIN TITULO)» DEL MISMO SERVIDOR Y DÍA TAMBIÉN SON DOS (19/11/2026, LKR 10/11: cinco en el #601).
    # Se queda con el nombre la del evento cargado; las demás llevan el suyo. Ver `choques_sin_titulo()`
    try:
        choques_st = choques_sin_titulo(grupos, guardados)
    except Exception as e:                               # noqa: BLE001
        choques_st = []
        for g in grupos:
            g.pop('_sin_titulo', None)
        print('   ⚠️ no pude separar las llaves sin título del mismo día (%s): quedan como siempre' % str(e)[:80])
    if choques_st:
        print('   -- dos llaves sin título del mismo servidor y día: cada una con su nombre --')
        for _antes, _nuevo, _sv_c, _fec_c, _por_c in choques_st:
            print('     %s · %s  %s' % (_sv_c, _fec_c, _por_c))
        print('')

    todas, dudas, sabidas = [], [], collections.Counter()
    ya_cargadas = []   # la que ya está en el ranking con otro nombre: ver `ya_cargada()`
    en_curso, incompletos, retenidos, descartados = [], [], [], []
    # 🏆 los «Bracket incompleto» cuyo campeón elegido ya no calza: su pregunta se vuelve a abrir (`con_campeon()`)
    campeon_viejo = set()
    # ⚠️ y los que sí calzan: dos llaves «(sin titulo)» del mismo servidor y día comparten la fila (tipo, detalle), y si
    # el campeón calza en una, la de la otra no se reabre (si no, se reabría en cada corrida)
    campeon_bien = set()
    _recs = _recalculados()
    para_org = []   # 🏁 lo que no se entendió de cada llave, para preguntarle a quien la publicó (`bot/finales.py`)
    _releer = E.releer_pendientes()   # 🔁 las llaves incompletas que se releen antes de preguntar (`marcar_releer()`)
    esperan, vidas_cargados, vidas_b = [], [], []   # los 5 vidas de #veredictos
    de_veredictos = []                                # las llaves que se cargaron como se jugaron, de #veredictos
    de_veredicto_viejo = []                           # ⚖️ lo de #veredictos que venció, del evento cargado
    # ⚖️ la de #veredictos que no reemplazó a la del organizador porque estaba recortada, y la que dice otra cosa y
    # espera a Dlx en ✅ Decidir: ver `llave_de_veredictos_para()`
    ver_recortadas, dos_llaves = [], []
    # 🔒 y la que ya está cargada con la de #veredictos y esta corrida cambiaría: ver `traba_de_veredictos()`
    ver_trabadas = []
    esperan_dlx = []
    para_segunda = []                                    # 🔬 las que mira la segunda lectura
    links_llaves = {}                   # 'evento|servidor|fecha' -> [links]
    podio_ev = {}                       # 'evento|servidor|fecha' -> {nombre: id}
    ident_ev = {}                       # 'evento|servidor|fecha' -> lo de identidad_de_grupo()
    homonimos_q = []                    # 👥 (evento, sv, fecha, lo de homonimos_de_ronda()): dos con el mismo nombre
    grafias_q = []                      # 🔤 (evento, sv, fecha, escrito, persona, por qué): la grafía de quien se anotó
    equipos_inf = []                    # los equipos con un solo nombre
    link_de = {}                        # (evento, fecha) y evento -> link
    import decidir as DEC
    repes = 0
    decididas = 0
    for g in grupos:
        # 🔴 EL SORTEO QUE EL ORGANIZADOR REHÍZO NO CUENTA: ver
        # `sin_sorteos_viejos()`. Antes del nombre y la fecha, que salen de
        # las llaves que quedan.
        antes_n = len(g['llaves'])
        g['llaves'] = sin_sorteos_viejos(g['llaves'])
        if len(g['llaves']) < antes_n:
            sabidas['sorteo rehecho: se queda la llave nueva'] += antes_n - len(g['llaves'])
        antes_n = len(g['llaves'])
        g['llaves'] = sin_copias_a_medias(g['llaves'])
        if len(g['llaves']) < antes_n:
            sabidas['copia con casilleros sin llenar: se queda la completa'] += antes_n - len(g['llaves'])
        # 🔴 UN NOMBRE POR GRUPO Y LAS BATALLAS SIN REPETIR. Ver
        # `nombre_de()` y `sin_repetir()`: dos mensajes del mismo evento
        # daban dos nombres -> dos numeros de evento -> contado dos
        # veces, que es el unico error de esta cadena que no se arregla
        # volviendo a correr.
        nom, fec = nombre_de(g), fecha_de(g)
        # 🔑 SIN TÍTULO, EL NOMBRE DE SU ANUNCIO: por la hora y, si hay dos, por quién publicó los dos. Primero el que
        # ya se le dio (`NOMBRES`), que manda aunque después aparezca un título: el nombre es un tercio de la identidad
        # del evento, y cambiarlo lo carga otra vez con otro número. ⚠️ No a un pedazo suelto (`_chico`): una final sola
        # no dice de qué evento es, y se llevaría el nombre de otro.
        inferido, por_hora = None, ''
        _ya = next((guardados[str(h.get('msg_id'))] for h in g['llaves']
                    if str(h.get('msg_id') or '') in guardados), None)
        if _ya:
            inferido = dict(_ya)
            # la huella de quien publicó el anuncio, si la de entonces faltaba y el anuncio sigue
            if not inferido.get('autor_h') and (_por_id.get(inferido.get('anuncio') or '') or {}).get('autor_h'):
                inferido['autor_h'] = _por_id[inferido['anuncio']]['autor_h']
            # y para cada mensaje del grupo: si la llave se reposteó y el mensaje viejo se borra, el nombre sigue
            for h in g['llaves']:
                if h.get('msg_id') and guardados.get(str(h['msg_id'])) != inferido:
                    nombres_nuevos[str(h['msg_id'])] = inferido
            nom, por_hora = inferido['nombre'], 'el que ya tenía'
        # 🔑 CON TÍTULO, DE UNA CUENTA NUEVA, Y SU ANUNCIO LO PUBLICÓ ESA MISMA CUENTA A ESA HORA (12/10/2026). Dlx: *«en la
        # página web hay bastantes eventos sin llaves… no debería serlo»*. Walker anunció MORTAL KOMBAT MAPACHE CUP y 7
        # minutos después publicó su llave como «BRACKET DEL TORNEO»; Colesito anunció «Competencia Rango Bronce» y 9
        # minutos después, «Fecha Rempalago Vol. 64…». Los dos quedaban retenidos «de broma» —cuenta nueva y ningún
        # anuncio con ESE nombre— y el calendario mostraba el anuncio sin llave. El anuncio de la misma cuenta a la hora
        # de la llave la respalda (la regla de `llave_de_broma()` para las sin título), queda guardado de qué anuncio es
        # —así el calendario la cruza— y si el título no dice nada («BRACKET DEL TORNEO»), lleva el nombre del anuncio.
        # 🏷️ CON TÍTULO DE PLANTILLA Y DE UNA CUENTA QUE YA PUBLICÓ LLAVES (punto 36 de la auditoría, 19/11/2026): el de su
        # anuncio, pero SÓLO si lo publicó esa misma cuenta a esa hora; si no, el título queda como está. «__ Inserte
        # Nombre de la Compe __» (#470) o «ORDEN DEL CHYPHER» (#596) de una cuenta conocida quedaban así. Queda guardado
        # (`NOMBRES`), porque el anuncio se va de la lista y la llave se vuelve a leer. Las dos, en `nombre_con_titulo()`
        elif nom != '(sin titulo)' and g['llaves'] and not any(h.get('vidas') for h in g['llaves']):
            nom, inferido, por_hora = nombre_con_titulo(g, nom, anuncios_l, tomados, conocidos, de_anuncio)
            if inferido is not None:
                for h in g['llaves']:
                    if h.get('msg_id'):
                        nombres_nuevos[str(h['msg_id'])] = inferido
        elif nom == '(sin titulo)' and g['llaves'] and not g['llaves'][0].get('_chico') \
                and not any(h.get('vidas') for h in g['llaves']):
            inferido, por_hora = anuncio_de_llave(g, anuncios_l, tomados)
            if inferido:
                nom = inferido['nombre'].strip()
                tomados.add(str(inferido.get('msg_id') or ''))
                _sv_i, _aid = codigo_servidor(g['llaves'][0].get('guild'))[0], str(inferido.get('msg_id') or '')
                # 🔴 DOS ANUNCIOS CON EL MISMO NOMBRE EL MISMO DÍA SON DOS EVENTOS (06/10/2026). FFA hizo dos «PRITTY
                # FREE» el 05/10 —la Clasificatoria 2 a la 1 AM y la 3 a las 10:55 PM—, cada llave tomó el nombre de
                # su anuncio y, con la misma (nombre, servidor, fecha), quedaron en UN evento: el #402, con dos
                # finales, y la Clasificatoria 3 sin página (Snow: «la página no puso esa compe»). Dos llaves del
                # MISMO anuncio sí son uno —una llave en dos mensajes—; de dos anuncios, no: la segunda lleva lo que
                # agrega su título, o la hora (`nombre_propio()`). Un nombre ya guardado no se toca: es su identidad
                _otro = de_anuncio.get((nom, _sv_i, fec))
                if _otro and _aid and _otro != _aid:
                    _antes, nom = nom, nombre_propio(g, nom, inferido)
                    por_hora += ' · «%s» ya era de otro anuncio ese día: queda «%s»' % (_antes, nom)
                de_anuncio.setdefault((nom, _sv_i, fec), _aid)
                _r = {'nombre': nom, 'anuncio': _aid, 'sv': _sv_i, 'autor_h': inferido.get('autor_h') or ''}
                for h in g['llaves']:
                    if h.get('msg_id'):
                        nombres_nuevos[str(h['msg_id'])] = _r
        # 🔴 SIN TÍTULO Y SIN ANUNCIO, Y OTRA LLAVE DE ESE DÍA YA ES «(sin titulo)» (19/11/2026, LKR 10/11): el nombre que
        # le dio `choques_sin_titulo()`, guardado para que quede fijo. Sólo si el anuncio no la nombró: el suyo manda. Y
        # queda como `inferido`, igual que en las corridas que siguen, que entran por `_ya` (lo mismo que `_choque`)
        _st = None if _ya else g.get('_sin_titulo')
        if _st and nom == SIN_TITULO:
            nom = _st['nombre']
            por_hora = (por_hora + ' · ' if por_hora else '') + _st['por']
            inferido = {'nombre': nom, 'anuncio': '', 'sv': _st['sv'], 'autor_h': ''}
            for h in g['llaves']:
                if h.get('msg_id'):
                    nombres_nuevos[str(h['msg_id'])] = inferido
        # 🔴 Y CON TÍTULO, DOS EVENTOS QUE SE LLAMAN IGUAL EL MISMO DÍA TAMBIÉN SON DOS (18/11/2026): el nombre que les dio
        # `choques_de_titulo()`, guardado para que quede fijo —el que se queda con el título también—. Después de los
        # caminos de arriba: el de una cuenta nueva con un título vacío («BRACKET DEL TORNEO») ya lleva el de su anuncio
        # y se llama distinto. ⚠️ Y queda como `inferido`, igual que en las corridas que siguen —ahí entra por `_ya`—:
        # si la primera la viera por el título y las demás por lo guardado, `llave_de_broma()` podría decir otra cosa
        _ch = None if _ya else (g.get('_choque') or g.get('_choque_queda'))
        if _ch and nom == _ch['de']:
            nom = _ch['nombre']
            por_hora = (por_hora + ' · ' if por_hora else '') + _ch['por']
            inferido = {'nombre': nom, 'anuncio': (inferido or {}).get('anuncio') or _ch['anuncio'], 'sv': _ch['sv'],
                        'autor_h': (inferido or {}).get('autor_h') or _ch['autor_h']}
            for h in g['llaves']:
                if h.get('msg_id'):
                    nombres_nuevos[str(h['msg_id'])] = inferido
        # 🔴 EL NOMBRE DE UN 5 VIDAS TAMBIÉN SE GUARDA (07/10/2026). `nombre_vidas()` lo saca del anuncio a esa hora y,
        # sin anuncio, de la hora: la corrida de las 11:33 AM leyó la tanda de FFA de las 7:57 sin su anuncio y la cargó
        # como «5 VIDAS 07:57» (#420); la de las 11:57 ya lo tenía y la cargó OTRA VEZ como «MAÑANA DE LLUVIA VOL 1»
        # (#421). El nombre es un tercio de la identidad: el primero que se le da, queda
        if not _ya:
            for h in g['llaves']:
                if h.get('vidas') and h.get('msg_id'):
                    nombres_nuevos[str(h['msg_id'])] = {'nombre': nom, 'anuncio': '', 'autor_h': '',
                                                        'sv': codigo_servidor(h.get('guild'))[0]}
        # 🔴 Y NUNCA OTRO NOMBRE PARA UNA LLAVE YA CARGADA (19/11/2026, #651): ni el que se iba a guardar recién ni el que
        # ya estaba guardado. Al final de todos los caminos de arriba, que son los que escriben en `NOMBRES`; una llave
        # con título que no pasa por ahí sigue como siempre (`ya_cargada()`). Ver `nombre_de_la_cargada()`
        nom, inferido, por_hora = conservar_nombre_cargado(g, nom, inferido, por_hora, fec, _ya, nombres_nuevos)
        # 🗑️ Y LA LLAVE BORRADA, CON EL NOMBRE QUE SE GUARDA PARA SU GRUPO (20/11/2026): es su primer link
        # (`links_del_grupo()`), y por el mensaje de ese link el calendario cruza la llave con su anuncio
        # (`llaves_web.cruzar()`) y `gente_evento` la encuentra. Lo mismo que se hace con cada mensaje del grupo
        nombres_nuevos.update(nombres_de_la_borrada(g, nombres_nuevos, guardados))
        if inferido is not None or nom == '(sin titulo)':
            sin_titulo.append((nom, codigo_servidor((g['llaves'] or [{}])[0].get('guild'))[0], fec, por_hora,
                               inferido is not None))
        # 🔑 EL LINK DE LA LLAVE MÁS NUEVA DEL GRUPO, para que la pregunta
        # de ✅ Decidir sobre este evento lleve al mensaje: «(sin titulo)»
        # sin link obligaba a buscar la llave a mano en tres servidores.
        _lk = ['https://discord.com/channels/%s/%s/%s'
               % (h['guild'], h['canal_id'], h['msg_id'])
               for h in sorted(g['llaves'], key=lambda x: str(x.get('cuando') or ''))
               if h.get('guild') and h.get('canal_id') and h.get('msg_id')]
        # 🔴 CON EL SERVIDOR EN LA CLAVE. Era `(nombre, fecha)` y `nombre`:
        # dos llaves «(sin titulo)» de dos servidores daban la misma clave y
        # la pregunta de una llevaba al mensaje de la otra (auditoría del
        # 25/09/2026). Por nombre solo queda nada más si ese nombre es de UN
        # grupo: ante la duda, sin link, que es mejor que el link equivocado.
        if _lk:
            for _h in g['llaves']:
                link_de[(nom, codigo_servidor(_h.get('guild'))[0], fec)] = _lk[-1]
            link_de[nom] = None if nom in link_de else _lk[-1]
        # 🖼️ DE UNA LLAVE EN IMÁGENES, LAS FILAS SALEN DE LA MÁS NUEVA (`sin_imagenes_viejas()`), y recién acá: el nombre,
        # la fecha, lo ya guardado, el anuncio y el link de arriba salen de TODAS las del grupo. Si el filtro corría antes
        # (en `agrupar()`), una imagen publicada después de medianoche le movía la fecha al evento (20/11/2026)
        _gi = sin_imagenes_viejas(g)
        if _gi['_viejas']:
            sabidas['imagen vieja de la misma llave: se queda la más nueva'] += len(_gi['_viejas'])
            g = _gi
        # 🔑 LA LLAVE COMO SE JUGÓ, DE #VEREDICTOS, MANDA (02/10/2026). Dlx: *«el orden verdadero de las llaves para ese
        # evento estaba en el canal de veredictos»*. La DOS GENERACIONES VOL 2 (FFA) tenía la llave del organizador mal
        # actualizada —ACH y DXG que no pelearon, un «pasan 2» que no fue, un octavo sin nadie— y en #votaciones estaba
        # la noche entera. Si una llave de veredictos es ESTE evento y está completa, se cargan sus batallas en lugar de
        # las del organizador: ver `llave_de_veredictos_para()`. El nombre, la fecha y el link siguen siendo del grupo
        # 🔴 Y SÓLO SI TIENE TODAS LAS BATALLAS QUE SE JUGARON (19/11/2026, #556 y #564): la recortada deja la del
        # organizador, y la que además trae otras se pregunta (`dos_llaves`, más abajo) con lo que Dlx haya elegido
        # ⚠️ CON LA MISMA CLAVE CON QUE SE ANOTA LA PREGUNTA (`dos_llaves`, con `ligas[0]`): el servidor de la primera
        # llave que CUENTA, no el de la primera del grupo. Si el grupo empezaba con una de un servidor que no cuenta, la
        # respuesta de Dlx no se encontraba nunca y el evento quedaba retenido (20/11/2026)
        _lg_g = ligas_de(g)
        _sv_g = _lg_g[0] if _lg_g else codigo_servidor((g['llaves'] or [{}])[0].get('guild'))[0]
        _mot_v = []
        _v = llave_de_veredictos_para(g, motivo=_mot_v, elegida=lambda: DEC.llave_elegida(nom, _sv_g, fec))
        _dos_v = None
        for _cl, _que in _mot_v:
            if _cl == 'dos':
                _dos_v = _que
            else:
                ver_recortadas.append((nom, _sv_g, fec, _que))
        if _v:
            _sv_v = codigo_servidor(_v['g'])[0]
            _hv = hallazgo_de_veredicto(_v, g['llaves'][0], quien=personas(
                _sv_v, {d: n for h in g['llaves'] for d, n in (h.get('menciones') or {}).items()}),
                conocidos=inscriptos_de(_sv_v))
            g = dict(g, llaves=[_hv], plantel=plantel(_hv['texto']))
            de_veredictos.append((nom, codigo_servidor(_v['g'])[0], fec, len(_v['batallas'])))
        # 🔑 EL FORMATO, TAMBIÉN DEL ANUNCIO (14/10/2026): por el nombre, o el anuncio que se le dio a la llave sin título;
        # si ya no está en la lista, el que se guardó la vez anterior. Ver `formato_de()`. ⚠️ Antes de `filas_de()`
        # (revisión del 20/11/2026), para que `homonimos_de_ronda()` vea el draft que sólo dice el anuncio, como
        # `marcar_revividos()`; se arma igual que antes, con las llaves que quedan después de #veredictos
        _sv_f = codigo_servidor((g['llaves'][0] if g['llaves'] else {}).get('guild'))[0]
        _clf = '|'.join((nom, _sv_f, fec))
        try:
            _anf = LW.anuncio_de(nom, _sv_f, datetime.date.fromisoformat(LW.fecha_iso(fec)), anuncios_l)
        except (ValueError, TypeError):
            _anf = None
        if _anf is None:
            _yf = next((nombres_nuevos.get(str(h.get('msg_id'))) or guardados.get(str(h.get('msg_id')))
                        for h in g['llaves'] if str(h.get('msg_id') or '') in nombres_nuevos
                        or str(h.get('msg_id') or '') in guardados), None)
            _anf = _por_id.get(str((_yf or {}).get('anuncio') or ''))
        _fmt = formato_de(_anf)
        if _fmt:
            formatos_nuevos[_clf] = _fmt
        else:
            _fmt = formatos_viejos.get(_clf, '')
        # 👥 EN UN DRAFT, EL PARÉNTESIS SON LOS DEL EQUIPO: ver `parentesis_de_draft()`. Antes de leer la llave
        _par_draft = False
        if E.DRAFT.search(_fmt or '') or any(E.DRAFT.search(h.get('texto') or '') for h in g['llaves']):
            _ll_d = [dict(h, texto=parentesis_de_draft(h.get('texto') or '')) for h in g['llaves']]
            _par_draft = any(x['texto'] != (h.get('texto') or '') for x, h in zip(_ll_d, g['llaves']))
            g = dict(g, llaves=_ll_d)
        del_grupo, d_grupo = [], []
        # 🪪 quién es cada nombre según la cuenta que se anotó, con todos los mensajes del evento: ver `de_la_cuenta()`
        _cta = cuenta_de_grupo(g['llaves'], nom, _sv_f, fec)
        for h in g['llaves']:
            f, d, sab = filas_de(h, nombre=nom, fecha=fec,
                                 gente_grupo=g['plantel'], formato=_fmt, cuenta=_cta)
            del_grupo += f
            d_grupo += d
            sabidas.update(sab)
        if _par_draft:
            del_grupo = capitan_de_draft(del_grupo)
        _txt = [h.get('texto') or '' for h in g['llaves']]
        # los nombres de cada mención de estas llaves, para los walk-ins
        _ids = {}
        for h in g['llaves']:
            for did, ns in ids_de(h).items():
                _ids.setdefault(did, [])
                _ids[did] += [n for n in ns if n not in _ids[did]]
        # ⚠️ LAS MARCAS DE LLAVE NO SON PARA UN 5 VIDAS: `sin_repetir()` se
        # comería las revanchas, y las marcas tocan las filas en su lugar
        _quien = personas(codigo_servidor((g['llaves'][0] if g['llaves'] else {}).get('guild'))[0],
                          {d: n for h in g['llaves'] for d, n in (h.get('menciones') or {}).items()})
        # 🔑 NI PARA LA DOBLE ELIMINACIÓN (07/10/2026): el que baja a perdedores aparece otra vez después de perder
        # —`marcar_revividos()` lo haría revivido— y la revancha de la final `sin_repetir()` se la comería. Sólo
        # los pokemones. Ver `escuchar.DOBLE_G`
        _doble = any(E.es_doble(E.rondas_de(t)) for t in _txt)
        limpias = [] if any(h.get('vidas') for h in g['llaves']) else (
            marcar_pokemones(list(del_grupo), _txt) if _doble else marcar_revividos(
                marcar_walkins(marcar_pokemones(sin_repetir(del_grupo), _txt), _txt, _ids, quien=_quien,
                               sv=codigo_servidor((g['llaves'][0] if g['llaves'] else {}).get('guild'))[0]),
                _txt, formato=_fmt, cuenta=_cta))
        # 🔑 EL EQUIPO CON UN SOLO NOMBRE (TEAM VENECIA), AL FINAL: el revivido
        # y el walk-in se miran con la llave tal cual la escribieron. Ver
        # `marcar_equipos()`.
        if limpias:
            _cu = min((str(h.get('cuando') or '') for h in g['llaves']), default='')
            limpias, _inf = marcar_equipos(limpias, _txt, cuando=_cu)
            equipos_inf += _inf
            # quien ganó su ronda y no siguió, si Dlx dijo que la cobra (Geoka, 02/10/2026)
            limpias = marcar_cobra(limpias)
            # y la ronda que la escala no paga, si Dlx dijo cuánto (FVS UNDER, 12/10/2026): ver `motor._paga()`
            limpias = marcar_paga(limpias)
            # y el nombre que en ESE servidor es otra persona (Carlosss y Number VE en DDF): ver `otro_en_servidor()`
            limpias = otro_en_servidor(limpias, codigo_servidor((g['llaves'][0] if g['llaves'] else {}).get('guild'))[0],
                                       cuenta=_cta)
            # y el que en ESE evento era otra persona, si Dlx lo dijo desde un reporte (13/10/2026): `otro_en_evento()`
            limpias = otro_en_evento(limpias)
            # y el nombre que es el comienzo de otro, con la bandera de ese otro: «CARLOS🇪🇨» es Carlosss (`por_bandera()`)
            limpias = por_bandera(limpias)

        # 🔴 SIN CAMPEÓN NO SE SUMA NADA. La guía de formatos de Dlx
        # (23/09/2026) abre con *«esto se decide ANTES de sumar nada»*, y
        # entre los descartes pone «Resultado desconocido» —no se sabe
        # quién ganó la final— y «Bracket incompleto». Hasta el 24/09 se
        # cargaba lo que se pudiera leer y la duda iba a `Pendientes`, o
        # sea que **se sumaba primero y se preguntaba después**: el patrón
        # que la guía denuncia — *«la IA tiende a procesar lo ambiguo en
        # vez de descartarlo»*.
        #
        # ⚠️ Lo destapó una llave de FFA del 23/09 que nadie veía porque
        # `SEMIFINAL` a secas no era un encabezado. Con eso arreglado
        # aparecía «(sin titulo)»: dos cuartos donde no pasaba nadie,
        # gente en semis que no estaba en cuartos y una final ilegible.
        # Se iban a escribir **3 filas**, o sea puntos de cuartos para tres
        # personas de un evento que la guía descarta entero.
        #
        # ⚠️ Y NO ES LO MISMO «TODAVÍA NO» QUE «NUNCA». La llave se va
        # completando durante la noche, así que una sin final puede estar
        # en curso: esa espera sin sumar y sin ir a `Pendientes` —no es
        # una duda, es un evento que no terminó—. Recién cuando lleva
        # `QUIETA_H` horas sin que nadie la toque pasa a ser un
        # `Bracket incompleto`, que es un tipo que la hoja ya tenía.
        #
        # ⚠️ Sólo en servidores que CUENTAN: las llaves de los de
        # `solo_identidad` no dan filas por diseño, y sin esto cada una
        # parecería un evento sin campeón.
        ligas = ligas_de(g)
        # 🔴 LO QUE LA GUÍA NO DEJA SUMAR SE RETIENE ENTERO, antes de
        # preguntar por el campeón: una fase previa sin batallas descarta
        # el evento (Parte 2, §12) y una llave rumbo al Interserver usa
        # otro sistema de puntos (§11.2) — *«preguntá para cuál de los
        # dos rankings es»*.
        # 🔑 LO QUE DLX DECIDIÓ EN ✅ DECIDIR MANDA. «No cuenta» no se suma
        # nunca —aunque después alguien complete la llave—, y «cuenta»
        # destraba un evento retenido por Interserver o por una fase sin
        # batallas. Ver `sheet/decidir.py`.
        dec = DEC.decision_evento(nom, ligas[0], fec) if ligas else None
        if dec == 'no cuenta':
            descartados.append((nom, ligas[0], fec))
            continue
        # 🔑 UN EVENTO DE VIDAS DE #VEREDICTOS (Dlx, 28/09/2026: «A y b»): se
        # carga solo (A) y va a ✅ Decidir para confirmarlo (B). Ver
        # `filas_vidas()` y `escuchar.vidas()`.
        #
        # ⚠️ SUS FILAS VAN TAL CUAL, sin `sin_repetir()` ni las marcas de
        # llave: la misma pareja se cruza varias veces y el orden es el dato.
        vs = [h for h in g['llaves'] if h.get('vidas')]
        if vs and ligas:
            V = vs[0]['vidas']
            hq = horas_quieta(g)
            # en juego: la tanda se corta a los 45 min sin mensajes
            if not V['terminada'] and hq is not None and hq < VIDAS_CERRADO_H:
                en_curso.append((nom, hq))
                continue
            # 🔴 UNA BATALLA SIN GANADOR FRENA EL EVENTO ENTERO: cambia quién
            # cayó y cuándo. Se pregunta, y el evento espera la respuesta —no
            # es un bracket incompleto—.
            if d_grupo:
                for d in d_grupo:
                    dudas.append(tuple(d) + (DEC.detalle_batalla(nom, ligas[0], fec, d[1], d[4]),
                                             _lk[0] if _lk else ''))
                esperan.append((nom, len(d_grupo)))
                continue
            if not del_grupo:
                continue
            todas += del_grupo
            links_llaves['|'.join((nom, ligas[0], fec))] = _lk
            vidas_cargados.append((nom, ligas[0], fec, len(del_grupo)))
            if dec is None:
                vidas_b.append(('Vidas cargado', 'veredictos de Discord',
                                '%s · %s · %s' % (nom, ligas[0], fec),
                                resumen_vidas(del_grupo, V['vidas'])
                                + (' · %s' % _lk[0] if _lk else '')))
            continue
        motivo = None
        for h in g['llaves']:
            t = h.get('texto') or ''
            fase = fase_sin_batallas(t)
            if fase:
                motivo = ('la fase %s lista gente sin mostrar batallas: la '
                          'guía (Parte 2, §12) descarta el evento entero'
                          % fase.lower())
                break
            if INTERSERVER.search(t):
                motivo = ('es una llave rumbo al Interserver, que tiene su '
                          'propio sistema de puntos (guía, Parte 2, §11.2): '
                          '¿cuenta también para el Ranking Global?')
                break
        # 📢 Y LA QUE EL ORGANIZADOR CANCELÓ ANTES DE TERMINARLA (Dlx, 05/11/2026: «dale»): ver `cancelada()`
        if ligas and not motivo and dec != 'cuenta':
            _cx = cancelada(g, nom, ligas[0], fec, anuncios_l)
            motivo = motivo_cancelada(_cx) if _cx else None
        # 🔑 Y LA LLAVE DE BROMA: autor nuevo y sin anuncio (Dlx, 28/09, «A»)
        if ligas and not motivo and dec != 'cuenta':
            motivo = llave_de_broma(g, conocidos, anuncios_l, nom, ligas[0], fec,
                                    inferido=inferido, por_hora=por_hora)
        # 🔎 Y LA QUE PUDO FALSIFICAR SU ORGANIZADOR (Dlx, 11/11/2026: «construye la verificación de llaves»): el que
        # gana su propia llave, la copia de otra ya cargada, y el organizador observado que juega. Ver
        # `bot/verificar_llaves.py`, con lo medido sobre la T1. Lo demás que mira sólo se muestra en «Ver llave»
        if ligas and limpias:
            try:
                import llaves_web as _LWv
                _dia_v = _LWv.fecha_iso(fec)
            except Exception:                                # noqa: BLE001
                _dia_v = ''
            _mv, _ver = VL.revisar(g, limpias, nom, ligas[0], fec, _dia_v, prev=_prev_v, obs=_obs_v)
            _kv = '|'.join(str(limpias[0].get(c) or '').strip() for c in ('evento', 'servidor', 'fecha'))
            if _mv and dec == 'cuenta':
                _ver['rev'] = 1
            if _kv:
                ver_llaves[_kv] = _ver
            if not motivo and _mv and dec != 'cuenta':
                motivo = _mv
                # 📣 y Dlx se entera, una vez por llave (Dlx, 11/11/2026: «avísame también qué retuvo la verificación»)
                ver_ret.append((_kv or '|'.join((nom, ligas[0], fec)), nom, ligas[0], fec, _mv, _lk[0] if _lk else ''))
            if not _mv or dec == 'cuenta':
                VL.sumar(_prev_v, (nom, ligas[0], fec), limpias, ligas[0], _dia_v, g)
        if ligas and motivo and dec != 'cuenta':
            # 🔗 CON EL LINK DE ESTE GRUPO, no el de la clave (revisión del frente, 20/11/2026): `link_de` guarda uno por
            # (nombre, servidor, fecha) y con dos grupos en la misma clave gana el último que pasó por acá —la misma causa
            # que le dio a la #7 el link del #601—. Una llave de broma sin final que comparte la clave con el evento
            # cargado llevaba el link del cargado, y entonces `decidir.borraria_otra()` (sin batallas, por el link) no
            # frenaba su «No cuenta», que borraba los dos
            retenidos.append((nom, ligas[0], fec, motivo, _lk[-1] if _lk else ''))
            continue
        # 🔬 y la llave como está en Discord, para la segunda lectura (`bot/segunda_lectura.py`), al final de todo
        if ligas and not _v and g['llaves']:
            _u = max(g['llaves'], key=lambda x: str(x.get('cuando') or ''))
            para_segunda.append((_u, nom, ligas[0], fec, _lk[-1] if _lk else ''))
        # ⚖️ LA DEL ORGANIZADOR Y LA DE #VEREDICTOS DICEN COSAS DISTINTAS (`llave_de_veredictos_para()`): no se carga
        # ninguna hasta que Dlx elija en ✅ Decidir. Cargar una y que después elija la otra pediría un recálculo
        if ligas and _dos_v:
            # 🔒 y si el evento YA está cargado (con cualquiera de las dos), la pregunta lo dice y no se cierra sola por
            # tener campeón, que lo tiene desde antes (`pendientes._resuelto_ya()`, 20/11/2026)
            if cargado_como(nom, ligas[0], fec):
                ver_trabadas.append((nom, ligas[0], fec, 'ya está cargado, y ' + _dos_v))
            else:
                dos_llaves.append((nom, ligas[0], fec, _dos_v))
            continue
        # ⏸️ Y LO QUE ESPERA UNA RESPUESTA DE DLX NO CAMBIA SOLO (01/12/2026): ver `ESPERAN_A_DLX`
        _esp = espera_a_dlx(nom, ligas[0], fec, cargado_como(nom, ligas[0], fec), dec) if ligas else None
        if _esp:
            esperan_dlx.append((nom, ligas[0], fec, _esp))
            continue
        # 🔒 Y LA QUE YA ESTÁ CARGADA CON LA DE #VEREDICTOS NO CAMBIA SOLA (20/11/2026, #556 y #564): cargar es reemplazar,
        # así que la recortada —o la memoria de #veredictos vencida— la volvía a pagar con la del organizador sin que Dlx
        # lo eligiera. Se retiene y se pregunta, con los puntos de antes y de después: ver `traba_de_veredictos()`
        if ligas and not _v and not any(h.get('vidas') for h in g['llaves']):
            _tr, _tq = traba_de_veredictos(nom, ligas[0], fec, g, limpias,
                                           elegida=DEC.llave_elegida(nom, ligas[0], fec))
            if _tr:
                ver_trabadas.append((nom, ligas[0], fec, _tq))
                continue
        # 🔑 LA BATALLA QUE DECIDIÓ DLX EN ✅ DECIDIR entra como una batalla
        # más: el que perdió cobra su ronda y, de a dos, es un duelo. La que
        # sigue sin decidir se pregunta sola, UNA POR BATALLA (ver
        # `decidir.detalle_batalla()`), con el link de la llave.
        # 🔴 Y VA ANTES DE PREGUNTAR POR EL CAMPEÓN (05/10/2026): la final que
        # decidió Dlx ES el campeón. Iba después, así que una llave cuya final
        # no lo decía quedaba «incompleta» aunque Dlx hubiera dicho quién ganó
        # (el torneo de grupos de la ACADEMIA del 03/10: *«2. Abyssus»*).
        n_leidas = len(limpias)   # antes de sumar lo decidido: ver `repes`
        base, quedan, _dec0 = (limpias[0] if limpias else {}), [], decididas
        for d in d_grupo:
            if len(d) < 5 or not ligas:
                quedan.append(d)
                continue
            det = DEC.detalle_batalla(nom, ligas[0], fec, d[1], d[4])
            gano = DEC.decision_batalla(det)
            if gano is None:
                quedan.append(tuple(d) + (det, _lk[-1] if _lk else ''))
                continue
            decididas += 1
            # 🔑 SE JUGÓ Y NADIE SIGUIÓ (`decidir.NADIE`, 07/10/2026): una fila por cada uno contra el primero, sin
            # ganador —no hay duelo— y con `cobra:` para todos, así cada uno cobra la ronda (`motor`, el bucle COBRA)
            if gano == DEC.NADIE:
                lados = list(d[4])
                for otro in lados[1:]:
                    limpias.append({
                        'evento': base.get('evento') or nom, 'servidor': base.get('servidor') or ligas[0],
                        'fecha': base.get('fecha') or fec,
                        'participantes': base.get('participantes') or len(g['plantel']),
                        'ronda': d[1].lower(), 'ladoA': lados[0], 'ladoB': otro, 'ganador': '',
                        'notas': '; '.join('cobra: %s' % x for x in lados) + '; nadie siguió: ✅ Decidir'})
                continue
            # ⚠️ POR NOMBRE Y NO POR TEXTO (05/11/2026): lo contestado guarda el lado como se leía ese día, y si el lector
            # después le saca un adorno ya no es igual al de hoy. «💀 Carlosmo» contra «Carlosmo» daba un Carlosmo contra
            # Carlosmo en la #552
            gano = _lado_decidido(gano, d[4])
            for otro in [x for x in d[4] if x != gano] if gano else []:
                limpias.append({
                    'evento': base.get('evento') or nom, 'servidor': base.get('servidor') or ligas[0],
                    'fecha': base.get('fecha') or fec,
                    'participantes': base.get('participantes') or len(g['plantel']),
                    'ronda': d[1].lower(), 'ladoA': gano, 'ladoB': otro, 'ganador': gano,
                    'notas': ('triple (%d bandas); ' % len(d[4]) if len(d[4]) > 2 else '')
                    + 'ganador: ✅ Decidir'})
        d_grupo = quedan
        # ⚖️ Y LO QUE DECIDIÓ #VEREDICTOS Y YA VENCIÓ, del evento cargado (19/11/2026): ver `de_veredicto_cargado()`. Sin
        # esto el #597 —cargado, con campeón— pasaba a «sin campeón» a los 7 días del veredicto de su final
        # ⚠️ y sólo lo que de verdad venció: con un veredicto de esa pareja todavía en la memoria, la duda es una revancha
        # o una corrección, y se le pregunta a Dlx (`veredicto_vigente()`)
        _rv = []
        if ligas and d_grupo and limpias:
            _cv = cargada_de(g, nom, ligas[0], fec)
            _nv, d_grupo, _rv = sumar_veredicto_vencido(
                limpias, d_grupo, _cv, base, nom, ligas[0], fec, len(g['plantel']),
                vigente=lambda lados, _ll=g.get('llaves') or []: veredicto_vigente(lados, _ll, quien=_quien))
            if _rv:
                limpias = por_bandera(otro_en_evento(otro_en_servidor(limpias + _nv, ligas[0], cuenta=_cta)))
                de_veredicto_viejo.append((nom, ligas[0], fec, len(_rv), _cv.get('n')))
        # 👥 y los equipos de las filas que sumó ✅ Decidir, ANTES de los nombres por servidor: ver `equipos_de_lo_decidido()`
        _vidas_g = any(h.get('vidas') for h in g['llaves'])
        _cu_g = min((str(h.get('cuando') or '') for h in g['llaves']), default='')
        # (los nombres por servidor y por bandera de esas filas van justo abajo, para lo decidido de todas las llaves)
        limpias = lo_sumado_con_equipos(limpias, n_leidas, _txt, _cu_g, equipos_inf, vidas=_vidas_g)
        # y las filas que sumó ✅ Decidir, con los nombres que en ESE servidor son otra persona (`otro_en_servidor()` ya
        # corrió sobre las leídas; aplicarlo otra vez no cambia lo que ya estaba): «Yo mc» en FFA es Cronox (07/10/2026)
        if decididas and ligas:
            limpias = por_bandera(otro_en_evento(_con_grafias_de_grupo(otro_en_servidor(limpias, ligas[0], cuenta=_cta), ligas[0], g,
                                                                       _quien)))
        # 🔑 y el ganador que Dlx corrigió desde un reporte, aunque la llave diga otro (13/10/2026): `ganador_forzado()`.
        # Al final, con todas las filas —también las de ✅ Decidir— y los nombres ya corregidos
        limpias = ganador_forzado(limpias)
        # 🎮 y los refuerzos de una ronda, si Dlx los dijo (KISS OF SHINIGAMI, 01/12/2026): `pokemon_decidido()`. Al final
        # por lo mismo: la final de la #633 la arma ✅ Decidir, recién arriba
        limpias = pokemon_decidido(limpias)
        # 🔑 Y LOS WALK-INS, OTRA VEZ, CON LAS FILAS DE ✅ DECIDIR (07/10/2026). Se marcaban antes de sumarlas, así que
        # quien jugó una batalla decidida no constaba en esa ronda: en la DEM UZBEKISTAN (FFA, 06/10) Provenza ganó sus
        # cuartos como «za» —«pasó Za», Dlx— y salía «Walk-in 2» en semis; y Saz, que entró de reemplazo a esos
        # cuartos, no salía walk-in. Sólo en las llaves con algo decidido en esta corrida: las demás no cambian.
        if (decididas > _dec0 or _rv) and limpias and not any(h.get('vidas') for h in g['llaves']):
            for f in limpias:
                if 'Walk-in' in str(f.get('notas') or ''):
                    f['notas'] = '; '.join(x for x in re.split(r'\s*;\s*', f['notas'])
                                           if x and not re.match(r'Walk-in \d+:', x))
            limpias = marcar_walkins(limpias, _txt, _ids, quien=_quien, sv=ligas[0] if ligas else None)
        # 🔑 EL GANADOR QUE LA LÍNEA MARCA («• Ganado # 19🇲🇦 vs CHOP🇭🇳», la final de MORTAL KOMBAT MAPACHE CUP, DDF,
        # 11/10/2026): el campeón está escrito, no hay que preguntárselo a nadie. Ver `ganador_marcado()`
        _n_fin = len(limpias)
        if d_grupo and limpias and not tiene_campeon(limpias):
            _q2, _b = [], limpias[0]
            for d in d_grupo:
                _fin = len(d) >= 5 and ('campeón' in str(d[3]).lower()
                                        or str(d[1]).upper().replace(' ', '') in ('FINAL', 'GRANFINAL'))
                gm = ganador_marcado(_txt, d[4]) if _fin else None
                if not gm:
                    _q2.append(d)
                    continue
                for otro in [x for x in d[4] if x != gm]:
                    limpias.append({'evento': _b.get('evento') or nom, 'servidor': _b.get('servidor') or (ligas or [''])[0],
                                    'fecha': _b.get('fecha') or fec,
                                    'participantes': _b.get('participantes') or len(g['plantel']),
                                    'ronda': d[1].lower(), 'ladoA': gm, 'ladoB': otro, 'ganador': gm,
                                    'notas': 'ganador: marcado en la llave'})
            d_grupo = _q2
        # 🔑 LA FINAL QUE LA LLAVE NO ESCRIBIÓ, si Dlx dijo cuál fue (`final` en la decisión del evento): COMPE DE
        # UDDI (22/09) puso en la final sólo «ERIAN» —el ganador— y nunca la batalla (Dlx: *«3. Sí»*, ganó Erian).
        fd = DEC.final_decidida(nom, ligas[0], fec) if ligas else None
        # 🔎 lo que Dlx dijo de la final o del campeón, ya puesto: manda sobre la forma (ver abajo, `tiene_campeon()`)
        _por_dlx = False
        if fd and not tiene_campeon(limpias):
            _por_dlx = True
            for otro in [x for x in fd['lados'] if x != fd['ganador']]:
                limpias.append({
                    'evento': base.get('evento') or nom, 'servidor': base.get('servidor') or ligas[0],
                    'fecha': base.get('fecha') or fec,
                    'participantes': base.get('participantes') or len(g['plantel']),
                    'ronda': 'final', 'ladoA': fd['ganador'], 'ladoB': otro, 'ganador': fd['ganador'],
                    'notas': 'final: ✅ Decidir'})
        # 👥 y los equipos de esas finales (la marcada en la llave y la de ✅ Decidir), como los de arriba, y 🔀 DESPUÉS sus
        # nombres por servidor y por bandera: entran después del último `otro_en_servidor()`, y «223🇦🇹-LIBERIA🇦🇪» le
        # llegaba al motor con «223🇦🇹» crudo, que en FFA es Six (20/11/2026). Ver `lo_sumado_con_equipos()`
        limpias = lo_sumado_con_equipos(limpias, _n_fin, _txt, _cu_g, equipos_inf, sv=ligas[0] if ligas else None,
                                        vidas=_vidas_g, cuenta=_cta)
        # 🏆 Y EL CAMPEÓN QUE DLX ELIGIÓ EN UN «BRACKET INCOMPLETO» (13/10/2026): ver `con_campeon()`
        cd = DEC.campeon_decidido(nom, ligas[0], fec) if ligas else None
        # 🏆 y el «sin campeón» que Dlx contestó manda sobre la llave que DESPUÉS se lee con campeón (#617, la corona al
        # pie): ver `sin_campeon_contestado()`
        limpias, _gan_llave = sin_campeon_contestado(limpias, cd)
        if _gan_llave:
            print('   🏆 %s · %s · %s: la llave dice campeón %s y en ✅ Decidir se contestó «sin campeón»: queda lo '
                  'contestado (los dos finalistas, el promedio). «Ganó %s» lo cambia'
                  % (nom[:30], ligas[0], fec, _gan_llave, _gan_llave))
            _por_dlx = True
        if cd and not tiene_campeon(limpias):
            limpias, d_grupo, _calza = con_campeon(limpias, d_grupo, cd, {
                'evento': base.get('evento') or nom, 'servidor': base.get('servidor') or ligas[0],
                'fecha': base.get('fecha') or fec, 'participantes': base.get('participantes') or len(g['plantel'])})
            # 👥 y los equipos de las filas que sumó (R24, R26, el campeón): la #621 (FDS) cobraba «last 🏳️‍⚧️ - Leyenda
            # x5 🇦🇷:» como una persona. ANTES de los nombres por servidor, como arriba: `equipos_de_lo_decidido()`
            if _calza and not _vidas_g:
                limpias = equipos_de_lo_decidido(limpias, _txt, _cu_g, equipos_inf)
            # ⚠️ y si ya no calza (la llave creció o cambió), la pregunta vuelve: ver `con_campeon()`
            if not _calza:
                print('   🏆 %s · %s · %s: el campeón que eligió Dlx (%s) ya no calza con la llave: la pregunta vuelve'
                      % (nom[:30], ligas[0], fec, cd.get('ganador')))
                campeon_viejo.add('%s · %s · %s' % (nom, ligas[0], fec))
            else:
                campeon_bien.add('%s · %s · %s' % (nom, ligas[0], fec))
                _por_dlx = True
            # 🔀 y las filas que sumó, con las mismas reglas por nombre que las leídas: salen de la decisión con el nombre
            # tal cual, y «Pepe Mujica🇦🇷» de una semifinal sin final (#622, FDS) seguía siendo Pepe Mujica y no LRS —el
            # paso 0c lo corregía y esto lo volvía a escribir—. Aplicarlas otra vez no cambia lo ya cambiado (12/11/2026)
            limpias = por_bandera(otro_en_evento(_con_grafias_de_grupo(otro_en_servidor(limpias, ligas[0], cuenta=_cta), ligas[0], g,
                                                                       _quien)))
        # 🔎 Y LA QUE NO TIENE FORMA DE LLAVE TAMPOCO TIENE CAMPEÓN (#562 FMS ZZZ, LKR, 02/11/2026): más de dos batallas
        # en la final. Ver `tiene_campeon()` y `sin_campeon()`. Salvo que Dlx ya haya dicho algo: un «Sí cuenta», o la
        # final o el campeón que eligió en ✅ Decidir
        _forma = not (dec == 'cuenta' or _por_dlx)
        hq = horas_quieta(g) if ligas else None
        _como = sin_campeon(limpias, d_grupo, hq, lambda: pausada(g, ligas[0]), forma=_forma) if ligas else None
        if _como:
            # 🔎 la final tiene ganador y no forma de llave: se dice también mientras espera
            _n_fin = len(final_como_llave(limpias, d_grupo)['rondas'][0]['b'])
            if _forma and tiene_campeon(limpias):
                print('   🔎 %s · %s · %s: la leí con %d batallas en la final, y una final tiene a lo sumo dos: no tiene '
                      'forma de llave y no se carga' % (nom[:30], ligas[0], fec, _n_fin))
            if _como == 'en curso':
                en_curso.append((nom, hq))
            elif _como == 'mal leída':
                retenidos.append((nom, ligas[0], fec, MAL_LEIDA % _n_fin))
            else:
                # 🏆 la última ronda primero, también lo que sí tiene ganador: de ahí salen los «Ganó X» (`ultima_ronda_de()`)
                incompletos.append((nom, ligas[0], fec, ultima_ronda_de(limpias, d_grupo)))
            # 🏁 SIN CAMPEÓN: se le pregunta al organizador cuando la llave lleva una hora quieta, no doce
            if (hq is not None and hq >= _preguntar_h() and not pausada(g, ligas[0])
                    and any(str(d[1]).upper().replace(' ', '') in ('FINAL', 'GRANFINAL') for d in d_grupo)):
                # 🔁 antes, releerla `RELEER_VECES` corridas (`marcar_releer()`): el campeón suele estar en Discord
                if marcar_releer(g, nom, ligas[0], fec, _releer):
                    _org = para_organizador(g, nom, ligas[0], fec, d_grupo)
                    if _org:
                        para_org.append(_org)
            continue
        # 🔴 y la que ya está cargada con otro nombre no se suma otra vez (el FFA WORLD CUP, #366 y #409: ver `ya_cargada()`)
        ya = ya_cargada(nom, ligas[0], fec, limpias) if ligas else None
        if ya:
            ya_cargadas.append((nom, ligas[0], fec, ya))
            continue
        # 👥 y el mismo nombre con dos banderas en una ronda, si no se sabe quién es cada uno: se pregunta
        # (`homonimos_de_ronda()`; lo deja `filas_de()` en cada llave). ⚠️ ANTES DEL 🔒 (revisión del 20/11/2026): FAT
        # BATTLES PALOOZA T.3 FECHA 6 (#438, ACAD, 09/10) la corrigió el recálculo, y el `continue` de abajo se saltaba
        # la pregunta: «ZETRYKO 🇨🇴» se quedaba en 0 en la tabla cargada sin que nadie preguntara quién es. Lo cargado no
        # cambia —el 🔒 sigue mandando—; sólo se pregunta
        if limpias:
            _vh = set()
            for h in g['llaves']:
                for d in h.get('_homonimos') or ():
                    _kh = tuple(sorted(d['escritos'].items()))
                    if _kh not in _vh:
                        _vh.add(_kh)
                        homonimos_q.append((limpias[0].get('evento') or nom, limpias[0].get('servidor') or '',
                                            limpias[0].get('fecha') or fec, d))
        # 🔒 lo que corrigió el recálculo y no cambió desde entonces se queda como está (`corregido_por_recalculo()`)
        _rc = corregido_por_recalculo(nom, ligas[0], fec, g, _recs) if ligas else None
        if _rc:
            print('   🔒 #%s %s · %s · %s: lo corrigió el recálculo y la llave no cambió desde entonces, se queda'
                  % (_rc, nom[:30], ligas[0], fec))
            continue
        dudas += d_grupo
        # 🏁 CON CAMPEÓN Y BATALLAS SIN GANADOR: el evento terminó, se le pregunta ya (`bot/finales.py`)
        if ligas and d_grupo and marcar_releer(g, nom, ligas[0], fec, _releer):
            _org = para_organizador(g, nom, ligas[0], fec, d_grupo)
            if _org:
                para_org.append(_org)
        repes += len(del_grupo) - n_leidas
        if g.get('_ruta'):
            for f in limpias:
                f['notas'] = ('%s · %s' % (f.get('notas') or '', g['_ruta'])).strip(' ·')
        todas += limpias
        # quien publicó una llave que se carga ya no es nuevo
        if limpias:
            conocidos.update(k for k in map(huella_autor, g['llaves']) if k)
            # y el podio con mención dice quién es quién (Dlx, 28/09, «A»)
            _pm = podio_de_grupo(g, limpias, lambda x: DEC.norm(DEC._sin_bandera(x)))
            if _pm:
                podio_ev['%s|%s|%s' % (DEC.norm(limpias[0].get('evento') or nom),
                                       limpias[0].get('servidor') or '',
                                       limpias[0].get('fecha') or fec)] = _pm
            # y lo demás que la llave dice de quién es quién (01/10/2026)
            _id = identidad_de_grupo(g)
            if _id:
                ident_ev['%s|%s|%s' % (DEC.norm(limpias[0].get('evento') or nom),
                                       limpias[0].get('servidor') or '',
                                       limpias[0].get('fecha') or fec)] = _id
            # 🔤 y la grafía corta o con una letra cambiada que se le dio a quien se anotó (`grafias_del_evento()`)
            for _e, _p, _por in sorted({x for h in g['llaves'] for x in h.get('_grafias') or ()}):
                grafias_q.append((limpias[0].get('evento') or nom, limpias[0].get('servidor') or '',
                                  limpias[0].get('fecha') or fec, _e, _p, _por))
        # 🔑 LOS LINKS DE LA LLAVE EN DISCORD, para «Ver llaves» del hub.
        # Acá es el único lugar donde existen: `Entrada` tiene nueve
        # columnas y el mensaje no es una. Van todos los del grupo —un
        # organizador que corrige y re-publica deja dos—, el más nuevo al
        # final. Ver `sheet/llaves_web.py`.
        # 🗑️ Y PRIMERO EL DE LA LLAVE QUE SE BORRÓ, si es ésta (20/11/2026,
        # RANKED 1 de FDS): el instante del evento es el del link más viejo
        # (`llaves_web.instantes()`), y de ahí la Asistencia de la semana. Ver
        # `links_del_grupo()`.
        if limpias:
            k = '|'.join(str(limpias[0].get(c) or '').strip()
                         for c in ('evento', 'servidor', 'fecha'))
            links_llaves[k] = links_del_grupo(g)
    if repes:
        print('   %d batalla(s) repetida(s) entre mensajes del mismo '
              'evento: se cuentan una vez\n' % repes)

    # ⚠️ UNA FILA POR EVENTO, NO POR BATALLA. Una persona revisa un
    # evento, no una batalla suelta: veinte avisos de la misma llave
    # son un aviso.
    por_evento = collections.defaultdict(list)
    for ev, ronda, quienes, razon, *_ in dudas:
        por_evento[ev].append('%s: %s' % (ronda.lower(), quienes))

    print('   %d fila(s) para `Entrada`' % len(todas))
    ULTIMA.clear()
    ULTIMA.update(filas=todas, dudas=dudas, en_curso=en_curso, incompletos=incompletos, ya_cargadas=ya_cargadas,
                  descartados=descartados, retenidos=retenidos)
    for ev, sv_i, fec_i, nb in vidas_cargados:
        print('   ❤️ %s (%s · %s): 5 vidas de #veredictos, %d batalla(s)' % (ev, sv_i, fec_i, nb))
    for ev, sv_i, fec_i, nb in de_veredictos:
        print('   ⚖️ %s (%s · %s): la llave como se jugó, de #veredictos (%d batallas)' % (ev, sv_i, fec_i, nb))
    for ev, sv_i, fec_i, nb, n_c in de_veredicto_viejo:
        print('   ⚖️ %s (%s · %s): %d batalla(s) de #veredictos que ya venció, del #%s cargado' % (ev, sv_i, fec_i, nb, n_c))
    for ev, sv_i, fec_i, que in ver_recortadas:
        print('   ⚖️ %s (%s · %s): se queda la del organizador, %s' % (ev, sv_i, fec_i, que))
    for ev, sv_i, fec_i, que in dos_llaves:
        print('   ⚖️ %s (%s · %s): espera en ✅ Decidir, %s' % (ev, sv_i, fec_i, que))
    for ev, sv_i, fec_i, que in ver_trabadas:
        print('   🔒 %s (%s · %s): queda como está cargado, %s'
              % (ev, sv_i, fec_i, que or 'porque Dlx eligió la de #veredictos'))
    for ev, sv_i, fec_i, _q in esperan_dlx:
        print('   ⏸️ %s (%s · %s): queda como está cargado hasta que Dlx conteste en ✅ Decidir' % (ev, sv_i, fec_i))
    for ev, nb in esperan:
        print('   ⏸️ %s: 5 vidas que espera %d batalla(s) en ✅ Decidir' % (ev, nb))
    if decididas:
        print('   %d batalla(s) con el ganador que eligió Dlx en ✅ Decidir' % decididas)
    print('   %d evento(s) a `Pendientes`   (de %d batalla(s) sin resolver)'
          % (len(por_evento), len(dudas)))
    print('\n   -- limitaciones conocidas: se cuentan, NO se encolan --')
    for k, v in sabidas.most_common():
        print('     %-46s %d' % (k[:46], v))
    if por_evento:
        print('\n   -- lo que SI va a Pendientes --')
        for ev, cosas in list(por_evento.items())[:8]:
            print('     %-32s %d batalla(s)' % (ev[:32], len(cosas)))
    if en_curso:
        print('\n   -- en curso: sin campeón todavía, no se suma hasta la '
              'final --')
        for ev, hq in en_curso:
            print('     %-32s tocada hace %.1f h' % (ev[:32], hq))
    if incompletos:
        print('\n   -- Bracket incompleto: sin campeón y quieta %d h o más '
              '-> NO se suma, va a Pendientes --' % QUIETA_H)
        for ev, sv_i, fec_i, _c in incompletos:
            print('     %-32s %s · %s' % (ev[:32], sv_i, fec_i))
    if ya_cargadas:
        print('\n   -- ya está cargada con otro nombre: las mismas batallas -> NO se suma otra vez --')
        for ev, sv_i, fec_i, n_i in ya_cargadas:
            print('     %-32s %s · %s  es el #%s' % (ev[:32], sv_i, fec_i, n_i))
    if descartados:
        print('\n   -- Dlx dijo que no cuentan (✅ Decidir) --')
        for ev, sv_i, fec_i in descartados:
            print('     %-32s %s · %s' % (ev[:32], sv_i, fec_i))
    if retenidos:
        print('\n   -- retenidos: la guía no deja sumarlos --')
        for ev, sv_i, fec_i, mot, *_ in retenidos:
            print('     %-32s %s · %s\n        %s' % (ev[:32], sv_i, fec_i,
                                                   mot))
    if sin_titulo:
        print('\n   -- llaves sin título: el nombre sale de su anuncio (hora, y si hay dos, quién publicó) --')
        for ev, sv_i, fec_i, por, ok in sin_titulo:
            print('     %-32s %s · %s  %s %s' % (ev[:32], sv_i, fec_i, '←' if ok else '✗', por))

    if equipos_inf:
        print('\n   -- equipos con un solo nombre: quiénes cobran --')
        for ev, sv_i, fec_i, nom_i, ms, por in equipos_inf:
            print('     %-28s %s · %s · %s: %s (%s)'
                  % (ev[:28], sv_i, fec_i, nom_i,
                     ' + '.join(ms) if ms else 'nadie', por))
    if grafias_q:
        print('\n   -- 🔤 la grafía corta o con una letra cambiada de quien se anotó para el evento: cobra esa persona --')
        for ev, sv_i, fec_i, esc, per, por in grafias_q:
            print('     %-28s %s · %s · %s -> %s (%s)' % (ev[:28], sv_i, fec_i, esc, per, por))
    if homonimos_q:
        print('\n   -- 👥 el mismo nombre con otra bandera en la misma ronda, y no se sabe quién es cada uno: '
              'no se juntan, se pregunta --')
        for ev, sv_i, fec_i, d in homonimos_q:
            print('     %-28s %s · %s · %s: %s' % (ev[:28], sv_i, fec_i, d['ronda'].lower(),
                                                  ' / '.join(d['escritos'].values())))

    try:
        import finales as FIN
        for _f in FIN.para_preguntar(para_org, FIN._cargar()):
            print('   🏁 se le pregunta a <@%s> por %s · %s: %s'
                  % (_f['autor'], _f['evento'], _f['sv'], ' · '.join(FIN._cual(x) for x in _f['preguntas'])))
    except Exception:                                    # noqa: BLE001
        pass
    if not aplicar:
        print('\n   (simulacro: no escribí nada — corré con --aplicar)\n')
        return 0

    # 🔁 la cola de las llaves incompletas, para releerlas en la corrida siguiente (`marcar_releer()`)
    try:
        _cola = guardar_releer(_releer)
        if _cola:
            print('   🔁 %d llave(s) incompleta(s) en la cola para releer' % len(_cola))
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude guardar la cola de llaves para releer (%s)' % str(e)[:80])
    # 🏁 y la final sin ganador, al que publicó la llave: dos botones (`bot/finales.py`)
    try:
        import finales as FIN
        FIN.preguntar(para_org)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ finales: no pude preguntar (%s)' % str(e)[:80])
    # 📊 y lo que espera respuesta, al panel de cada socio (Dlx, 11/11/2026: «Panel del socio»)
    try:
        import finales as FIN
        FIN.publicar()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ finales: no pude dejarle las preguntas al panel del socio (%s)' % str(e)[:80])

    # el nombre que su anuncio le dio a cada llave sin título, sumado a lo de antes: el anuncio se va del canal y la
    # llave no (ver `NOMBRES`)
    if nombres_nuevos or borradas_nuevas:
        try:
            with io.open(NOMBRES, 'w', encoding='utf-8', newline='\n') as _f:
                json.dump({'_leeme': 'El nombre que le dio su anuncio a cada llave SIN título, por id del mensaje de '
                                     'la llave: la hora y, si hay dos anuncios, quién publicó los dos (autor_h, la '
                                     'huella, nunca la cuenta). Se guarda porque el anuncio se va del canal y la llave '
                                     'no: sin esto volvería a «(sin titulo)», otro evento con otro número. Lo escribe '
                                     'anuncio_de_llave() de bot/llaves_a_entrada.py. Dlx, 03/10/2026.',
                           'llaves': dict(guardados, **nombres_nuevos),
                           # 🗑️ y las publicaciones borradas que el lector ya reconoció (`fecha_de_la_borrada()`), por
                           # id del mensaje que esta lectura ya no trae: su primera ronda y la fecha que le dio a su llave
                           'borradas': dict(borradas_g, **borradas_nuevas)}, _f, ensure_ascii=False, indent=1,
                          sort_keys=True)
                _f.write('\n')
        except OSError as e:
            print('   ⚠️ no pude guardar los nombres de las llaves sin título (%s)' % str(e)[:60])

    # 🔑 el formato de cada evento según su anuncio: ver `formato_de()`. Sólo se agrega: lo ya guardado se queda
    if formatos_nuevos and any(formatos_viejos.get(k) != v for k, v in formatos_nuevos.items()):
        try:
            with io.open(FORMATOS, 'w', encoding='utf-8', newline='\n') as _f:
                json.dump({'_leeme': 'El formato de cada evento según su anuncio (modalidad · nombre del anuncio), por '
                                     'evento|servidor|fecha. Se guarda porque el anuncio se va de datos/anuncios.json y '
                                     'la llave se vuelve a leer: el formato decide cómo se lee quién vuelve (en '
                                     'pandillas, el que el ganador se lleva es drafteado, no revivido). Lo escribe '
                                     'formato_de() de bot/llaves_a_entrada.py. Dlx, 14/10/2026.',
                           'eventos': dict(formatos_viejos, **formatos_nuevos)}, _f, ensure_ascii=False, indent=1,
                          sort_keys=True)
                _f.write('\n')
        except OSError as e:
            print('   ⚠️ no pude guardar los formatos de los eventos (%s)' % str(e)[:60])

    # y los equipos con un solo nombre, para que `Pendientes` no pregunte
    # quién es «TEAM VENECIA» como si fuera una persona
    try:
        with io.open(EQUIPOS, 'w', encoding='utf-8', newline='\n') as _f:
            json.dump({'_leeme': 'Los equipos que una llave nombra con UN nombre (TEAM VENECIA): '
                                 'quiénes cobran, y por qué. Lo escribe marcar_equipos() de '
                                 'bot/llaves_a_entrada.py en cada corrida; lo lee Pendientes para '
                                 'no preguntar por ellos como si fueran personas. Dlx, 29/09/2026.',
                       'equipos': [{'evento': e, 'sv': s_, 'fecha': fe, 'equipo': n_,
                                    'integrantes': ms, 'por': p_}
                                   for e, s_, fe, n_, ms, p_ in equipos_inf]},
                      _f, ensure_ascii=False, indent=1)
            _f.write('\n')
    except OSError as e:
        print('   ⚠️ no pude guardar los equipos con un solo nombre (%s)' % str(e)[:60])

    # los links de cada llave, para que `procesar_entrada` los cuelgue de
    # su evento en `datos/llaves_t1.json` (misma corrida, mismo runner)
    try:
        with io.open(os.path.join(BASE, 'datos', 'llaves_links.json'), 'w',
                     encoding='utf-8', newline='\n') as _f:
            json.dump(links_llaves, _f, ensure_ascii=False, indent=1,
                      sort_keys=True)
    except OSError as e:
        print('   ⚠️ no pude dejar los links de las llaves (%s)' % str(e)[:60])
    # 🔎 y lo que ve «Ver llave» de cada una (`bot/verificar_llaves.py`): lo cuelga `sheet/llaves_web.py`
    try:
        VL.guardar(ver_llaves)
    except OSError as e:
        print('   ⚠️ no pude guardar la verificación de las llaves (%s)' % str(e)[:60])
    # 📣 lo que retuvo, al canal de Logs: una vez por llave (`VL.avisar()`)
    try:
        VL.avisar(ver_ret)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude avisar lo que retuvo la verificación (%s)' % str(e)[:60])
    # y quién ya publicó una llave que se cargó, para las de broma
    try:
        with io.open(AUTORES, 'w', encoding='utf-8', newline='\n') as _f:
            json.dump({'_leeme': 'Las huellas (sha1 recortado, no la cuenta) de quien ya publicó una '
                                 'llave que se cargó. Una llave de alguien que no está acá y sin '
                                 'anuncio espera en ✅ Decidir: ver llave_de_broma() en '
                                 'bot/llaves_a_entrada.py. Dlx, 28/09/2026: «A · sí».',
                       'huellas': sorted(conocidos)}, _f, ensure_ascii=False, indent=1)
            _f.write('\n')
    except OSError as e:
        print('   ⚠️ no pude guardar quién ya publicó una llave (%s)' % str(e)[:60])
    # y el podio con mención, sumado a lo de antes: la pregunta de ✅ Decidir
    # puede seguir abierta cuando la llave ya no está entre las que se leen
    try:
        try:
            with io.open(PODIO, encoding='utf-8') as _f:
                podio_todo = (json.load(_f) or {}).get('eventos') or {}
        except (OSError, ValueError):
            podio_todo = {}
        podio_todo.update(podio_ev)
        with io.open(PODIO, 'w', encoding='utf-8', newline='\n') as _f:
            json.dump({'_leeme': 'Quién es quién en el podio de cada llave, cuando el renglón '
                                 'menciona a UNA cuenta y el lado es UNA persona: evento|sv|fecha '
                                 '-> {nombre normalizado: Discord ID}. Lo usa decidir.por_discord(), '
                                 'como una inscripción. Dlx, 28/09/2026: «A · sí».',
                       'eventos': podio_todo}, _f, ensure_ascii=False, indent=1, sort_keys=True)
            _f.write('\n')
        if podio_ev:
            print('   🥇 el podio menciona a %d persona(s) en %d evento(s)'
                  % (sum(len(v) for v in podio_ev.values()), len(podio_ev)))
    except OSError as e:
        print('   ⚠️ no pude guardar el podio con mención (%s)' % str(e)[:60])
    # y lo demás que las llaves dicen de quién es quién, sumado a lo de antes
    try:
        try:
            with io.open(IDENTIDAD, encoding='utf-8') as _f:
                ident_todo = (json.load(_f) or {}).get('eventos') or {}
        except (OSError, ValueError):
            ident_todo = {}
        ident_todo.update(ident_ev)
        with io.open(IDENTIDAD, 'w', encoding='utf-8', newline='\n') as _f:
            json.dump({'_leeme': 'Quién es quién según cada llave: evento|sv|fecha -> menciones '
                                 '{nombre normalizado: Discord ID} (renglones «NOMBRE <@id>» y la '
                                 'mención que pasó de ronda con un nombre), crece [[antes, después]] '
                                 '(el mismo, escrito más largo o más corto de una ronda a otra) y '
                                 'parecido [[antes, después]] (pasó de ronda porque el nombre de '
                                 'después se le parece: una pista, no una prueba). Lo '
                                 'escribe identidad_de_grupo() de bot/llaves_a_entrada.py y lo usa '
                                 'sheet/decidir.py. Dlx, 01/10/2026: «mejorar la detección de '
                                 'personas automáticamente».',
                       'eventos': ident_todo}, _f, ensure_ascii=False, indent=1, sort_keys=True)
            _f.write('\n')
        if ident_ev:
            print('   🪪 las llaves dicen quién es quién: %d mención(es) con nombre, %d nombre(s) '
                  'que cambian y %d que pasan por parecido, en %d evento(s)'
                  % (sum(len(v.get('menciones') or {}) for v in ident_ev.values()),
                     sum(len(v.get('crece') or ()) for v in ident_ev.values()),
                     sum(len(v.get('parecido') or ()) for v in ident_ev.values()), len(ident_ev)))
    except OSError as e:
        print('   ⚠️ no pude guardar quién es quién de las llaves (%s)' % str(e)[:60])

    import pendientes as P
    # 📬 AL BUZÓN Y NO A LA HOJA `Entrada` (etapa 3a de sacar el Sheet, 11/11/2026): ver `procesar_entrada.BUZON`.
    # La guarda contra la duplicación —no volver a pegar una batalla que ya está, con la misma clave de siempre— vive
    # ahora en `procesar_entrada.dejar_en_buzon()`. (Lo que pegaba en la hoja, con su relleno de columnas y su guardián
    # de ancho, está en el historial de git.)
    import procesar_entrada as _PE
    _n = _PE.dejar_en_buzon(todas)
    if _n != len(todas):
        print('   ⓘ %d batalla(s) ya estaban en el buzón: no se repiten' % (len(todas) - _n))
    print(('   ✅ %d fila(s) en el buzón' % _n) if _n else '   ✅ nada nuevo para el buzón')
    # ⚠️ TODO EN UN LOTE: una lectura de la cola y un pedido, no uno por
    # evento. Ver `pendientes.anotar_varios()`.
    # ⚠️ EL LINK VA AL FINAL DEL «POSIBLE MATCH», separado por « · »:
    # `decidir._link_llave()` lo saca de ahí y lo pone en la pregunta.
    con_link = lambda t, k: ('%s · %s' % (t, link_de[k]) if link_de.get(k) else t)
    # 🔑 UNA PREGUNTA POR BATALLA, y no una por evento con cuatro batallas
    # pegadas: cada una se contesta eligiendo quién ganó. En ✅ Decidir van
    # juntas bajo su evento, que es lo que pedía «una persona revisa un
    # evento, no una batalla suelta». Lo que no es una batalla —un servidor
    # sin código— sigue yendo como antes.
    batallas_q = [d for d in dudas if len(d) >= 7]
    lote = [('Batalla sin ganador', 'llaves de Discord', d[5],
             ('%s · %s' % (d[3], d[6])) if d[6] else d[3]) for d in batallas_q]
    lote += [('Llave sin resolver', 'llaves de Discord', ev,
              con_link(' | '.join(cosas[:4]), ev))
             for ev, cosas in por_evento.items()
             if not any(d[0] == ev for d in batallas_q)]
    # 📢 las canceladas nuevas, antes que nada: lo de abajo ya depende de que se sepa que se retuvieron
    guardar_canceladas()
    # ⚠️ Y LA LISTA DE LAS QUE SIGUEN SIN GANADOR. Se escribe en cada corrida.
    # 🔴 Faltar de acá NO es «el organizador la completó» (19/11/2026): una
    # batalla sale también si su llave no se leyó o su evento pasó a «sin
    # campeón». `pendientes._resuelto_ya()` la cierra con una prueba —una
    # decisión, o ganada en el evento cargado—, y `anotar_varios()` reabre la
    # que vuelve acá después de cerrada (`pendientes.reabrir_batallas()`).
    try:
        with io.open(os.path.join(BASE, 'datos', 'batallas_sin_ganador.json'), 'w',
                     encoding='utf-8', newline='\n') as _f:
            json.dump({'t': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                       'batallas': sorted(d[5] for d in batallas_q)}, _f, ensure_ascii=False, indent=1)
            _f.write('\n')
    except OSError as e:
        print('   ⚠️ no pude dejar la lista de batallas sin ganador (%s)' % str(e)[:60])
    # ⚠️ EL DETALLE LLEVA SERVIDOR Y FECHA, no sólo el nombre: la cola no
    # duplica por (tipo, detalle), y dos llaves sin título son dos eventos
    # que con el nombre solo se volverían una fila.
    lote += [('Evento dudoso', 'llaves de Discord',
              '%s · %s · %s' % (ev, sv_i, fec_i),
              pregunta_retenida(mot, (ev, sv_i, fec_i), link_de, *x))
             for ev, sv_i, fec_i, mot, *x in retenidos]
    lote += [('Bracket incompleto', 'llaves de Discord',
              '%s · %s · %s' % (ev, sv_i, fec_i),
              ' | '.join(['sin campeón y sin tocar hace %d h o más: la '
                          'guía (Parte 1) lo descarta y NO se sumó nada. Si '
                          'cuenta, completa la final en la llave' % QUIETA_H]
                         + cosas[:5]) + (' · %s' % link_de[(ev, sv_i, fec_i)]
                                         if link_de.get((ev, sv_i, fec_i)) else ''))
             for ev, sv_i, fec_i, cosas in incompletos]
    # ❤️ B: cada 5 vidas cargado solo, para que Dlx lo confirme o lo saque
    lote += vidas_b
    # 👥 y los dos con el mismo nombre que la bandera no dice quién es cada uno (`homonimos_de_ronda()`). ⚠️ El origen
    # no dice «llaves» a propósito: con «llaves», ✅ Decidir la lee como una llave retenida («No sumó nada porque…»)
    lote += [('Evento dudoso', 'llave: el mismo nombre con otra bandera', pregunta_homonimos(ev, sv_i, fec_i, d),
              link_de.get((ev, sv_i, fec_i)) or '')
             for ev, sv_i, fec_i, d in homonimos_q]
    # ⚖️ y la del organizador contra la de #veredictos, cuando dicen cosas distintas: ver `llave_de_veredictos_para()`
    lote += [('Dos llaves', 'llaves de Discord', '%s · %s · %s' % (ev, sv_i, fec_i),
              con_link(que[0].upper() + que[1:] + '. NO se sumó nada.', (ev, sv_i, fec_i)))
             for ev, sv_i, fec_i, que in dos_llaves]
    # 🔒 y la ya cargada con la de #veredictos, que esta corrida cambiaría (`traba_de_veredictos()`). Con otro ORIGEN:
    # ésta no se cierra sola porque el evento tenga campeón, que lo tiene desde antes (`pendientes._resuelto_ya()`)
    lote += [('Dos llaves', ORIGEN_TRABADA, '%s · %s · %s' % (ev, sv_i, fec_i),
              con_link(que[0].upper() + que[1:] + '. Queda como está hasta que elijas.', (ev, sv_i, fec_i)))
             for ev, sv_i, fec_i, que in ver_trabadas if que]
    # ⏸️ y lo que espera una respuesta de Dlx (`ESPERAN_A_DLX`): una vez por evento, como «Evento dudoso»
    lote += [('Evento dudoso', ORIGEN_ESPERA, '%s · %s · %s' % (ev, sv_i, fec_i),
              con_link(que[0].upper() + que[1:] + '. Queda como está cargado hasta que contestes.', (ev, sv_i, fec_i)))
             for ev, sv_i, fec_i, que in esperan_dlx]
    if lote:
        k = P.anotar_varios(lote)
        print('   ✅ %d nueva(s) en `Pendientes` (%d ya estaban)'
              % (k, len(lote) - k))
    # 🏆 Y LA DEL CAMPEÓN QUE YA NO CALZA SE VUELVE A ABRIR, con las batallas de ahora: `anotar_varios()` no repite una
    # (tipo, detalle) aunque esté resuelta, y el evento quedaba sin contar y sin preguntar (`con_campeon()`)
    _reab = [x for x in lote if x[0] == 'Bracket incompleto' and x[2] in campeon_viejo - campeon_bien]
    if _reab:
        # ⚠️ EN TRY: todo lo de arriba ya se escribió; si esto falla, el lector no sale con 1 por eso
        try:
            print('   🏆 %d pregunta(s) de campeón vuelven a ✅ Decidir' % P.reabrir_varios(_reab))
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no pude reabrir las preguntas de campeón (%s): quedan para la corrida siguiente' % str(e)[:80])
    # 🔬 LA SEGUNDA LECTURA, EN SOMBRA (Dlx, 22/12/2026): donde el lector duda, una IA copia la llave y ✅ Decidir pregunta si la
    # leyó bien. ⚠️ ACÁ, CON TODO YA ESCRITO, y en try: no toca `Entrada` ni nada de lo de arriba. Se apaga con `PRENDIDA`
    try:
        import segunda_lectura as SL2
        SL2.correr(para_segunda, P.anotar_varios)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ la segunda lectura no corrió (%s)' % type(e).__name__)
    # 🔴 ERA `todas_dudas`, QUE NO EXISTE — y la variable de verdad es
    # `dudas`. `NameError` en la ULTIMA linea del camino `--aplicar`, o
    # sea **despues** de escribir en `Entrada` y de anotar en
    # `Pendientes`: no se perdia nada, pero el script salia con **1**.
    #
    # ⚠️ Y ESO ES PEOR QUE PERDER ALGO, porque el ciclo lo corre cada hora
    # y `bot/pipeline.py` lo reporta como «⚠️ el lector salió con 1 (no
    # frena el ciclo)». Un aviso que aparece SIEMPRE no distingue el dia
    # que el lector falle de verdad. Medido el 22/09/2026: salia con 1 en
    # todas las corridas desde que existe el paso 1.
    #
    # ⚠️ Y NO LO ENCONTRABA NADIE porque el camino sin `--aplicar` no pasa
    # por aca: `python bot/llaves_a_entrada.py` a secas sale con 0. El
    # simulacro ejercita el camino que no importa — es la misma leccion
    # que el `sys.path` de `sheet/` en `pipeline.py`.
    print('   ✅ %d duda(s) en `Pendientes`\n' % len(dudas))
    return 0


if __name__ == '__main__':
    sys.exit(main())
