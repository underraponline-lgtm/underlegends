"""
CONSTRUIR EL POOL COMPETITIVO desde el Google Sheet
====================================================

Lee "Ranking Competitivo" y "Ranking Temporada" y escribe
`datos/competitivo_pool.json`, que es lo que consume la carta Competitiva.

    python3 sheet/construir_pool_competitivo.py

Necesita `creds.json` en la raiz. Corre DESPUES de construir_pool_temporada.py,
porque le pide prestados el WR, la racha y los avatares.

QUE CALCULA
-----------
- el subrango con signo (A+, A, A-, ...) partiendo cada tramo en tercios
- el puesto dentro del pais, del servidor y de la crew, siempre por Score
- los duelos NO salen del Sheet: viven en el acumulador. Si ya habia un
  competitivo_pool.json, se rescatan de ahi; si no, quedan en 0/0.

DE DONDE SALE CADA COSA
-----------------------
Competitivo: Score, Confianza, Ev y las 5 dimensiones (cabecera fila 12)
Temporada:   Win% y la racha, que es texto 'actual/maxima' (cabecera fila 16)
"""
import json
import os
import re
import sys
from collections import defaultdict

# 🔴 SIN ESTO, EL AVISO DE ERROR ES EL QUE REVIENTA. En Windows el
# stdout sale en cp1252, asi que `print('⚠️ no pude leer 1v1…')`
# —la unica linea con emoji de este modulo, y esta en el `except`—
# levanta `UnicodeEncodeError` y tumba el builder. O sea que el camino
# que existe para *seguir* cuando el Sheet falla es el que mata la
# corrida, y solo en la maquina de casa: en Actions es UTF-8 y no pasa.
# Es el guardia que tienen los otros 40 modulos del repo; este era el
# unico que imprime emoji y no lo tenia.
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

import gspread
from google.oauth2.service_account import Credentials

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# ⚠️ ESTA LINEA ES LO QUE PERMITE **IMPORTAR** ESTE MODULO, no sólo
# correrlo. Ver el mismo comentario en `construir_pool_temporada.py`:
# `python sheet/foo.py` pone `sheet/` en `sys.path[0]` solo, así que
# `from planillas import …` andaba de prestado.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
# ⚠️ EL ID VIVE EN `sheet/planillas.py`, NO ACA. Estaba copiado en
# cinco archivos: hoy coinciden y por eso no se nota, pero **la T1
# estrena planilla nueva** y ese dia el que se olvide de actualizar su
# copia lee la planilla vieja y devuelve datos validos de la temporada
# equivocada. No falla: miente.
from planillas import OFICIAL as SHEET  # noqa: E402

# El rango sale del Score. Siempre. Los mismos umbrales en las tres cartas.
UMBRAL = [('SSS', 82), ('SS', 73), ('S', 62), ('A', 48),
          ('B', 37), ('C', 26), ('D', 18)]
# Solo A, B, C y D llevan signo. SSS, SS, S y E van sin.
LIMITES = [('SSS', 82, 101), ('SS', 73, 82), ('S', 62, 73), ('A', 48, 62),
           ('B', 37, 48), ('C', 26, 37), ('D', 18, 26), ('E', 0, 18)]
CON_SIGNO = {'A', 'B', 'C', 'D'}

# ⚠️ SALE DE datos/crews.json, NO DE UN DICT ACA. Habia uno escrito a mano con
# 13 personas, de antes de que Dlx pasara la lista el 20/08/2026 con 48. Y como
# el builder es EL QUE DEJA `crew` y `pos_crew` en el pool, ese dict viejo
# significaba que ningun rebuild iba a traer las crews nuevas: el arreglo no
# estaba en re-correr el builder, estaba aca. Ver comun/crews.py.
import sys as _sys
_sys.path.insert(0, RAIZ)
from comun.crews import DE_CADA_UNO as CREWS
from comun.requisitos import minimo as _minimo


def con_puerta(letra, ev):
    """La letra, o `''` si todavía no tiene los eventos del Competitivo."""
    return letra if ev >= _minimo('competitivo', 'ev') else ''

MIN_GRUPO = 3      # con menos de 3, el puesto dentro del grupo no dice nada


def _oficial():
    """`f(nombre) -> bool` del portón (`bot/verificados.py`), o `None` si no se sabe."""
    try:
        _bot = os.path.join(RAIZ, 'bot')
        if _bot not in sys.path:
            sys.path.insert(0, _bot)
        import verificados as _VER
        return _VER.por_nombre()
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude saber quién es miembro (%s): numero a todos' % str(e)[:80])
        return None


def puestos_competitivo(pool, oficial=False):
    """`pos` y `total` del Competitivo: primero los que pasan su puerta.

    🔴 LA CARTA DECÍA #4 Y EL RANKING, #1. Dlx, 27/09/2026: *«la tarjeta
    competitiva de Makmah dice #4 posición del Competitivo, pero él es el
    único con tarjeta Competitivo, entonces debería decir #1»*. `pos` salía
    del Score entre TODAS las personas del pool (`piso=0`), y las tres de
    arriba tenían 9, 3 y 8 eventos: sin Competitivo. La vitrina ya contaba
    con la puerta de 10; la carta no.

    ⚠️ LOS DE AFUERA SIGUEN TENIENDO PUESTO, DESPUÉS DE LOS DE ADENTRO: su
    Competitiva no se emite, pero `gencomp` compara `pos` con números y un
    `None` lo tumbaría (lo corre entero `herramientas/puedo_generar.py`).
    `total` es cuántos pasan la puerta: el «de N» del Ranking Competitivo.

    🔑 Y DESDE «FUERA DE CONCURSO» (Dlx, 27/09/2026), ADENTRO ES PASAR LA
    PUERTA **Y SER MIEMBRO**: el número es de los miembros. Quien pasa la
    puerta y no lo es queda después, con puesto numérico por lo mismo de
    arriba. `oficial=None` numera a todos (sin saber quién es miembro no se
    le saca el puesto a nadie).
    """
    if oficial is False:
        oficial = _oficial()
    if oficial is None:
        es = lambda d: True                              # noqa: E731
    else:
        es = lambda d: oficial(d.get('raw') or d.get('n') or '')   # noqa: E731
    pide = _minimo('competitivo', 'ev')
    adentro = sorted((d for d in pool if d['ev'] >= pide and es(d)), key=lambda d: -d['score'])
    resto = sorted((d for d in pool if not (d['ev'] >= pide and es(d))),
                   key=lambda d: (d['ev'] < pide, -d['score']))
    for i, d in enumerate(adentro + resto, 1):
        d['pos'], d['total'] = i, len(adentro)
    return pool


def num(x):
    try:
        return float(str(x).replace(',', '').replace('%', '').strip() or 0)
    except ValueError:
        return 0.0


from comun.claves import clave as norm      # noqa: E402,F401

# 🔴 ERA UNA COPIA CON `[^a-z0-9]`, Y ESTE ARCHIVO ES LA FUENTE DE TODO.
# Medido sobre los 870 nombres reales: **Ржунимагу** salia con la clave
# vacia y **TøKīØ** con `tki`. La clave es lo que cruza esta hoja con la
# de Temporada, con el padron, con las crews y con R2 — o sea que una
# clave equivocada acá no rompe una carta, desconecta a esa persona
# de todo.
#
# Y la vacia es peor que la equivocada: dos vacios son **la misma persona**.
# Hoy hay uno solo, asi que no colisiona; el dia que entre un segundo nombre
# sin letras latinas, dos personas comparten fila y el pool no avisa.


# 🔴 LA MISMA BANDERA QUE EL POOL DE TEMPORADA: sólo países de la Liga.
# Esta tenía su propia copia sin el filtro, así que PARK JI-SUNG salía 🇯🇵 en
# su Servidor y sin país en su perfil (medido el 27/09/2026, 5 personas: la
# carta y la página leían dos pools con dos reglas). Una copia no discrepa:
# concuerda en el error hasta el día que una de las dos se arregla.
from construir_pool_temporada import bandera  # noqa: E402


def subrango(score):
    for k, a, b in LIMITES:
        if a <= score < b:
            if k not in CON_SIGNO:
                return k
            t = (b - a) / 3.0
            return k + '-' if score < a + t else (k if score < a + 2 * t else k + '+')
    return 'E'


def clasificar_duelos(filas, pais_de):
    """Las filas de `1v1` -> (todos, nacionales, internacionales).

    Devuelve `({k: (ganados, jugados)}, {k: [g, j]}, {k: [g, j]})`.

    🔴 ES UNA FUNCION Y NO CODIGO SUELTO PORQUE HOY NO SE PUEDE PROBAR
    CONTRA DATOS. `1v1` quedó vacía con el reset del 22/09, así que el
    camino que decide **el requisito de la carta País** no se ejecuta
    con nada real hasta el primer evento de la T1 — y ahí se estrenaría.
    Con la función aparte, su self-check la ejercita todos los días.

    ⚠️ UN DUELO SIN PAIS DE LOS DOS LADOS NO CUENTA PARA NINGUNO DE LOS
    DOS. No es lo mismo «peleó contra un extranjero» que «no sé de dónde
    es el rival»: meterlo en internacional infla el denominador de gente
    cuyo rival simplemente no está en el padrón.

    ⚠️ Y EL TOTAL SIGUE CONTANDO ESOS DUELOS. `duel_t` es «cuántos
    peleaste» y eso no depende de saber de dónde era el otro; lo que no
    se puede clasificar se cuenta en el total y en ninguno de los dos
    lados. Por eso `dna_t + din_t` puede ser menor que `duel_t`, y es
    correcto.
    """
    gan, jug = defaultdict(int), defaultdict(int)
    nac = defaultdict(lambda: [0, 0])
    inter = defaultdict(lambda: [0, 0])
    for f in filas:
        f = list(f) + [''] * 9
        a, b, g = (str(f[4]).strip(), str(f[5]).strip(), str(f[6]).strip())
        if not (a and b and g):
            continue
        ka, kb, kg = norm(a), norm(b), norm(g)
        jug[ka] += 1
        jug[kb] += 1
        gan[kg] += 1
        pa, pb = pais_de.get(ka, ''), pais_de.get(kb, '')
        if not (pa and pb):
            continue
        donde = nac if pa == pb else inter
        donde[ka][1] += 1
        donde[kb][1] += 1
        if kg in (ka, kb):
            donde[kg][0] += 1
    return ({k: (gan.get(k, 0), n) for k, n in jug.items()}, nac, inter)


def cruces_triples(llaves, pais_de, alias=None):
    """Los cruces de los TRIPLES, por persona: `{k: [nacionales, internacionales]}`.

    🔑 Dlx, 21/10/2026, por Kravitz —le ganó un triple a J19 y OKAM, los dos de Costa Rica, y su carta de País seguía
    en 0 nacionales—: *«debería contar, pero no para # de duelos»*. Un triple NO es un duelo (Dlx, 21/09: «sólo vale
    cuando el formato es 1v1») y por eso no entra a `1v1`, al Ranking Duelos ni al Win%; pero SÍ te cruzaste con cada
    uno de los otros dos. Esto cuenta esos cruces para el REQUISITO de la carta de País (`crn_t`/`cri_t`, ver
    `comun/requisitos.py`), y nada más.

    Una batalla cuenta si tiene tres lados o más, NINGUNO es un equipo (`equipos.es_equipo`: un triple de pandillas
    son tres equipos, no tres personas) y tiene ganador (una que espera en ✅ Decidir puede ser alguien que no se
    presentó). Cada uno suma un cruce con cada uno de los otros, gane o pierda: el requisito pide haber jugado. Sin
    país de los dos lados no cuenta para ninguno, como en `clasificar_duelos()`.
    """
    from equipos import es_equipo
    alias = alias or {}
    out = defaultdict(lambda: [0, 0])
    for ev in (llaves or {}).values():
        if not isinstance(ev, dict):
            continue
        for R in ev.get('rondas') or []:
            for b in (R.get('b') if isinstance(R, dict) else None) or []:
                lados = b[0] if b and isinstance(b[0], list) else []
                if len(lados) < 3 or len(b) < 2 or not str(b[1] or '').strip():
                    continue
                if any(es_equipo(x) for x in lados):
                    continue
                ks = [norm(alias.get(norm(x), x)) for x in lados]
                for i, a in enumerate(ks):
                    for j, c in enumerate(ks):
                        if i == j or a == c:
                            continue
                        pa, pc = pais_de.get(a, ''), pais_de.get(c, '')
                        if pa and pc:
                            out[a][0 if pa == pc else 1] += 1
    return out


def hechos_tags(pool, D=None, temp=None, memoria=True):
    """🏷️ Le pone a cada fila su `tg_c` (Competitiva) y su `tg_p` (País). Pura: no lee el Sheet —la temporada sale de
    `datos/temporada_pool.json`, que este ciclo ya escribió— y se prueba con `python sheet/hechos_tags.py`.

    ⚠️ NUNCA FRENA EL POOL: si algo falla, las filas salen sin los hechos y las cartas dibujan con lo que tienen."""
    try:
        import hechos_tags as _HT
        D = D or _HT.cargar()
        if temp is None:
            with open(os.path.join(RAIZ, 'datos', 'temporada_pool.json'), encoding='utf-8') as f:
                temp = json.load(f)
        hc, hp = _HT.competitivo(pool, D), _HT.pais(pool, temp, D)
        # 🌎 las stats de la carta de País (Dlx, 04/11/2026), que salen de lo mismo y hacen falta los puestos de arriba
        # (`memoria`: el mejor puesto de la temporada se guarda en datos/mejor_pos_pais.json; el self-check no lo toca)
        nac = _HT.nacionales(pool, temp, D, memoria=memoria)
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude calcular los hechos de los TAG (%s): salen con los de la fila' % str(e)[:80])
        return 0
    n = 0
    for d in pool:
        d.pop('tg_c', None)
        d.pop('tg_p', None)
        d.pop('nac', None)
        k = norm(d.get('raw'))
        if hc.get(k):
            d['tg_c'] = hc[k]
        if hp.get(k):
            d['tg_p'] = hp[k]
        if k in nac:
            d['nac'] = nac[k]
        n += bool(hc.get(k) or hp.get(k))
    print('   🏷️ hechos de los TAG: %d de %d con alguno' % (n, len(pool)))
    return n


def _self_check():
    """Que el corte nacional/internacional parta lo que dice partir."""
    mal = 0
    print('\n══ EL CORTE NACIONAL / INTERNACIONAL ══\n')
    pais = {'ana': 'Argentina', 'bea': 'Argentina',
            'cyn': 'Chile', 'dia': ''}
    F = lambda a, b, g: ['1', '', '', '', a, b, g, '', '']   # noqa: E731
    filas = [
        F('Ana', 'Bea', 'Ana'),      # nacional, gana Ana
        F('Ana', 'Bea', 'Bea'),      # nacional, gana Bea
        F('Ana', 'Cyn', 'Ana'),      # internacional, gana Ana
        F('Ana', 'Dia', 'Ana'),      # Dia no tiene país: no se clasifica
    ]
    todos, nac, inter = clasificar_duelos(filas, pais)
    casos = [
        ('Ana peleó 4 en total', todos['ana'] == (3, 4)),
        ('de esos, 2 nacionales y ganó 1', nac['ana'] == [1, 2]),
        ('1 internacional y lo ganó', inter['ana'] == [1, 1]),
        # 🔴 EL QUE NO SE PUEDE CLASIFICAR NO VA A NINGUN LADO
        ('el duelo contra quien no tiene país no entra en ninguno',
         nac['ana'][1] + inter['ana'][1] == 3 < todos['ana'][1]),
        ('y al rival sin país no se le inventa nada',
         nac['dia'] == [0, 0] and inter['dia'] == [0, 0]),
        ('Bea: 2 nacionales, 1 ganado', nac['bea'] == [1, 2]),
        ('Cyn: 1 internacional, 0 ganados', inter['cyn'] == [0, 1]),
        ('y Cyn no tiene nacionales', nac['cyn'] == [0, 0]),
    ]
    for que, ok in casos:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))

    # 🔴 EL REQUISITO DE PAIS SE MIDE CONTRA ESTO, asi que se comprueba
    # que el campo que `comun/requisitos.py` pide sea el que esto llena.
    sys.path.insert(0, RAIZ)
    from comun.requisitos import condiciones, falta
    # ⚠️ PAIS PIDE TRES DESDE EL 22/09 —nacionales, internacionales y
    # bandera— asi que esto comprueba que **los dos campos de duelos**
    # que este modulo llena sean los que el requisito mira. Mirar solo
    # el primero dejaria `din_t` sin cubrir, que es donde un typo se
    # esconde mejor: daria 0 para todos y la carta no saldria nunca.
    # 🤝 los triples (21/10/2026): Kravitz le gana a J19 y OKAM, los tres de Costa Rica → dos cruces nacionales
    # cada uno; uno de pandillas no cuenta, ni uno sin ganador
    pais3 = {'kravitz': 'Costa Rica', 'j19': 'Costa Rica', 'okam': 'Costa Rica', 'ana': 'Argentina'}
    ll3 = {'488': {'rondas': [{'b': [[['Kravitz', 'J19', 'OKAM'], 'Kravitz', 'triple (3 bandas)']]},
                              {'b': [[['Kravitz', 'Ana', 'J19'], '', 'sin ganador']]},
                              {'b': [[['Kravitz, Ana', 'J19, OKAM', 'Ana, OKAM'], 'Kravitz, Ana', 'triple (3 bandas)']]}]},
           '489': {'rondas': [{'b': [[['Ana', 'OKAM', 'J19'], 'Ana', 'triple']]}]}}
    tri = cruces_triples(ll3, pais3)
    for que, ok in (('un triple con dos de su país son dos cruces nacionales, gane o pierda', tri['kravitz'] == [2, 0] and tri['j19'][0] == 3),
                    ('y con otros dos de otro país, dos internacionales', tri['ana'] == [0, 2]),
                    ('uno sin ganador o de equipos no cuenta', tri['okam'] == [3, 1])):
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    campos = [c for _m, c, _q in condiciones('pais')]
    for c in ('crn_t', 'cri_t'):
        ok = c in campos
        mal += not ok
        print('\n   %s el requisito de País mira %r' % ('✅' if ok else '🔴', c))
    for dna, din, esp in ((2, 9, False), (3, 2, False), (3, 3, True)):
        fila = {'crn_t': dna, 'cri_t': din, 'cc': 'ar'}
        libre = falta('pais', fila) is None
        ok = libre == esp
        mal += not ok
        print('   %s %d nacional(es) y %d internacional(es): %s'
              % ('✅' if ok else '🔴', dna, din,
                 'la carta sale' if libre else 'bloqueada'))

    # el puesto del Competitivo, entre los que pasan su puerta (el caso de
    # Makmah del 27/09: cuarto por Score, único con 10 eventos)
    pide = _minimo('competitivo', 'ev')
    pool = puestos_competitivo([{'n': 'a', 'ev': pide - 1, 'score': 56.8},
                                {'n': 'b', 'ev': 3, 'score': 31.6},
                                {'n': 'm', 'ev': pide + 1, 'score': 26.9}], oficial=None)
    pos = {d['n']: (d['pos'], d['total']) for d in pool}
    for que, ok in [('quien pasa la puerta es #1 de 1, aunque tres lo superen en Score',
                     pos['m'] == (1, 1)),
                    ('los de afuera quedan después, con puesto (el generador no revienta)',
                     pos['a'] == (2, 1) and pos['b'] == (3, 1))]:
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', que))
    # 🔑 fuera de concurso: con 10 eventos pero sin ser miembro, no es el #1
    pool = puestos_competitivo([{'n': 'v', 'ev': pide + 3, 'score': 70.0},
                                {'n': 'm', 'ev': pide + 1, 'score': 26.9}],
                               oficial=lambda n: n == 'm')
    pos = {d['n']: (d['pos'], d['total']) for d in pool}
    ok = pos['m'] == (1, 1) and pos['v'] == (2, 1)
    mal += not ok
    print('   %s fuera de concurso: el miembro es #1 de 1 aunque otro tenga más Score  %s'
          % ('✅' if ok else '🔴', pos))
    # 🏷️ los hechos de los TAG llegan a la fila (y lo que no vale nada no se escribe)
    D = {'llaves': {'1': {'n': 1, 'dia': '2026-09-22', 'sv': 'FFA',
                          'tabla': [['Ana', 'Campeón', 1], ['Bea', 'Subcampeón', 1], ['Cyn', 'Tercero', 1]],
                          'rondas': [{'r': 'Final', 'b': [[['Ana', 'Bea'], 'Ana', '']]}]}},
         'rivales': [[1, '2026-09-22T20:00:00Z', 'Ana', 'Bea', 'Ana', 'prueba']],
         'mw': {}, 'precios': [], 'misiones': {}, 'divisiones': {}, 'semana': {}, 'ps': {}}
    filas = [{'raw': 'Ana', 'cc': 'ar', 'rango': 'B'}, {'raw': 'Bea', 'cc': 'ar', 'rango': 'B'},
             {'raw': 'Cyn', 'cc': 'ar', 'rango': ''}]
    # 🔴 SIN `memoria` (10/11/2026): con ella el `--auto` reescribía datos/mejor_pos_pais.json de verdad con esta gente de
    # mentira (no entraba nadie porque su país tiene menos de 20, y quedaba el archivo cambiado de fin de línea)
    n = hechos_tags(filas, D, temp=[], memoria=False)
    a = filas[0]
    ok = (n == 3 and a.get('tg_c', {}).get('fg') == 1 and a.get('tg_p', {}).get('primer')
          and filas[1].get('tg_c', {}).get('fp') == 1 and 'tg_c' not in filas[2]
          and filas[2].get('tg_p', {}).get('pionero'))
    mal += not ok
    print('   %s los hechos del TAG van a la fila: Ana ganó la final y fue la primera campeona; Cyn, sin duelos, no '
          'tiene `tg_c` pero sí es pionera (`tg_p`)' % ('✅' if ok else '🔴'))
    print('')
    return mal


def main():
    from reintentar import leer as _leer_reint   # ver `sheet/reintentar.py`
    _abierta = []

    def sh():
        """🗄️ EL OFICIAL, RECIÉN CUANDO HACE FALTA (12/11/2026, sacar el Sheet). Las vitrinas viven en datos/ desde la
        etapa 5b y `fuente_vitrina()` no llama a esto: abrir la planilla —y pedir `creds.json`— de entrada era una
        lectura al Sheet en cada corrida, y lo único que hoy obliga a tener la credencial."""
        if not _abierta:
            creds = os.path.join(RAIZ, 'creds.json')
            if not os.path.exists(creds):
                raise SystemExit('falta creds.json en la raiz del proyecto')
            # solo lectura: este script lee el Sheet y escribe JSON local. Ver explorar_sheet.py para el porque.
            sc = ['https://www.googleapis.com/auth/spreadsheets.readonly']
            gc = gspread.authorize(Credentials.from_service_account_file(creds, scopes=sc))
            # 🔴 ABRIR TAMBIÉN GASTA CUOTA: `open_by_key()` pide los metadatos del documento. Con reintento (el
            # 24/09/2026 el mismo agujero tumbó el ciclo de las 6:52 AM ET).
            _abierta.append(_leer_reint(lambda: gc.open_by_key(SHEET)))
        return _abierta[0]

    # de Temporada: WR y racha
    # ⚠️ con `lambda`: ver el mismo comentario en construir_pool_temporada
    # 🏆 etapa 4a de sacar el Sheet: la vitrina, de datos/ (comparando con el Sheet mientras dura la prueba)
    import espejo_t1 as _EJ
    t = _EJ.fuente_vitrina('Ranking Temporada',
                           lambda: _leer_reint(lambda: sh().worksheet('Ranking Temporada').get_all_values()),
                           'pool competitivo')
    # 🔴 LA CABECERA SE BUSCA. Ver `_cabecera()` en
    # `construir_pool_temporada.py`: la fila 16 describe el DISENIO de la
    # hoja, no el dato, y el dia que la vitrina se rehaga con la cabecera
    # arriba este `.index()` revienta con `ValueError`.
    from construir_pool_temporada import _cabecera
    fit, Ht = _cabecera(t, 'Rapero', 'Puntos')
    ct = lambda n: Ht.index(n)
    WR, RCH = {}, {}
    for r in [x for x in t[fit + 1:] if x and x[0].strip()]:
        k = norm(r[ct('Rapero')])
        WR[k] = r[ct('Win%')].strip()
        p = str(r[ct('🔥')]).split('/')          # texto, no numero
        RCH[k] = (int(num(p[0])), int(num(p[1])) if len(p) > 1 else 0)

    # lo que ya teniamos: duelos y avatares, que no estan en el Sheet
    DUE, AV = {}, {}
    prev = os.path.join(RAIZ, 'datos', 'competitivo_pool.json')
    if os.path.exists(prev):
        for x in json.load(open(prev, encoding='utf-8')):
            k = norm(x['full'])
            if x.get('duel_t'):
                DUE[k] = (x['duel_v'], x['duel_t'])
            if x.get('av', '').startswith('http'):
                AV[k] = x['av']

    # 🔴 Y AHORA LOS DUELOS PUEDEN SALIR DE UN REGISTRO DE VERDAD.
    #
    # Lo de arriba se rescata **del JSON anterior**, o sea de si mismo: cada
    # rebuild arrastra los mismos 4 de 138 y el numero solo puede quedarse
    # igual. `duel_t` y `duel_v` son **obligatorios en tres de las cuatro
    # tarjetas** y el resto muestra `0/0`.
    #
    # La hoja `1v1` del Operativo es el registro por combate, y desde el
    # 20/09/2026 se llena sola con `sheet/procesar_entrada.py`. Cuando tiene
    # filas, manda ella; cuando esta vacia, no pasa nada y sigue el rescate
    # de siempre.
    #
    # ⚠️ NO SE MEZCLAN. Un rapero sale del `1v1` **o** del JSON viejo, nunca
    # sumando los dos: el JSON viejo ya incluye combates que pueden estar
    # tambien en la hoja, y sumarlos contaria dos veces sin que nada falle.
    # El registro gana porque es el unico que se puede auditar.
    # 🔴 Y EL CORTE NACIONAL / INTERNACIONAL SALE DE ACA. Dlx,
    # 22/09/2026: *«País mínimo 3 duelos con una persona de la misma
    # nacionalidad que tú»* y *«me gustaría que el de países mire
    # principalmente los duelos nacionales e internacionales»*. O sea
    # que esto deja de ser un adorno de la carta y pasa a ser **el
    # requisito** y la base de su número.
    #
    # ⚠️ EL PAIS DEL RIVAL NO ESTA EN `1v1`: se resuelve cruzando el
    # nombre contra el padrón, que es donde vive el país. Por eso
    # `docs/sheet_t1.md` pide que `datos_duelos` guarde `a` y `b` como
    # `discord_id` — con el ID el cruce es exacto; con el nombre es un
    # parecido, y un parecido que falla **no inventa un duelo, pierde
    # uno**, que es la dirección segura.
    #
    # ⚠️ UN DUELO SIN PAIS DE LOS DOS LADOS NO CUENTA PARA NINGUNO DE
    # LOS DOS. No es lo mismo «peleó contra un extranjero» que «no sé
    # de dónde es el rival»: meterlo en internacional infla el
    # denominador de gente cuyo rival simplemente no está en el padrón.
    DE_1V1, NAC, INT = {}, defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    TRI = defaultdict(lambda: [0, 0])
    try:
        from padron import seguro as _pad_seguro          # noqa: F401
        import construir_padron as _PAD
        pais_de = {_PAD.norm(x['raw']): (x.get('pais') or '').strip()
                   for x in _PAD.cargar()}
        import espejo_t1 as _EJ
        # 🏁 sólo los de la temporada, como los Duelos (`espejo_t1.solo_temporada()`)
        DE_1V1, NAC, INT = clasificar_duelos(_EJ.fuente('1v1', 'pool competitivo', temporada=True), pais_de)
        # 🤝 y los cruces de los triples, para el requisito de País (ver `cruces_triples()`)
        try:
            with open(os.path.join(RAIZ, 'datos', 'llaves_t1.json'), encoding='utf-8') as _f:
                _ll = json.load(_f)
            try:
                with open(os.path.join(RAIZ, 'datos', 'akas.json'), encoding='utf-8') as _f:
                    _al = {norm(a): v for a, v in (json.load(_f).get('alias') or {}).items()}
            except (OSError, ValueError):
                _al = {}
            import llaves_web as _LW
            TRI = cruces_triples(_LW.de_la_temporada(_ll), pais_de, _al)
            print('   los triples suman cruces a %d persona(s)' % sum(1 for v in TRI.values() if v[0] or v[1]))
        except (OSError, ValueError) as e:
            print('   ⚠️ sin los triples (%s): el requisito de País cuenta sólo duelos' % str(e)[:60])
        if DE_1V1:
            print('   la hoja `1v1` tiene duelos de %d persona(s): mandan ella'
                  % len(DE_1V1))
            # 🔴 ENTERA, NO ENCIMA DEL JSON ANTERIOR. Era `DUE.update(DE_1V1)`:
            # pisaba a quien tiene duelos en la hoja y dejaba al resto con
            # lo que traía el pool viejo. Quien DEJÓ de tener un duelo —el
            # lector pasó su batalla a «triple» el 24/09— conservaba el
            # número viejo para siempre: Sin Limites, Focox y KC salían con
            # un duelo en la carta y ninguno en el perfil, cuatro días
            # (medido el 28/09/2026). Es «una columna que se arrastra de sí
            # misma» (CLAUDE.md). Con la hoja con datos, lo que no está en
            # la hoja es cero.
            DUE = dict(DE_1V1)
        else:
            print('   la hoja `1v1` está vacía: los duelos siguen saliendo '
                  'del JSON anterior')
    except Exception as e:                                # noqa: BLE001
        print('   ⚠️ no pude leer `1v1` (%s): sigo con el JSON anterior'
              % str(e)[:60])

    # 🔴 LAS FILAS SE CALCULAN, NO SE LEEN DE LA VITRINA. `Ranking
    # Competitivo` sólo lista a los de **10+ eventos** desde el
    # 23/09/2026 —decisión de Dlx—, así que usarla como fuente de datos
    # deja este pool en **0 personas**. Y este pool alimenta las cartas
    # de **País y Servidor**, que no piden 10 eventos: sin él, el OVR
    # Nacional sale de un Score cero y el orden dentro del rango queda
    # todo empatado.
    #
    # ⚠️ NO ALCANZABA CON UN FALLBACK PARA CUANDO ESTA VACIA. El día que
    # diez personas crucen el umbral, la vitrina tendría diez filas y
    # este pool se quedaría con **esas diez**, tirando a las demás —el
    # mismo bug, más tarde y más difícil de ver. Por eso se calcula
    # siempre, con `piso=0`.
    #
    # ⚠️ Y ES LA MISMA FUNCION QUE ESCRIBE LA VITRINA, con otro piso:
    # una sola definición del Score y de las cinco dimensiones.
    import espejo_t1 as _EJ
    import rankings as _RK
    _res = _EJ.fuente('Resultados', 'pool competitivo', temporada=True)
    _uno = _EJ.fuente('1v1', 'pool competitivo', temporada=True)
    _ag = _RK.agregar(_res, _uno)
    _por_pts = sorted(_ag.items(), key=lambda kv: -int(kv[1].get('Puntos') or 0))
    _orden = {k: i for i, (k, _v) in enumerate(_por_pts, 1)}
    _svde = {k: v.get('Sv', '') for k, v in _ag.items()}
    Hc = list(_RK.CAB_COMPETITIVO)
    # ⚠️ `oficial=None`: acá se quieren TODOS numerados; el puesto oficial lo
    # pone `puestos_competitivo()` más abajo
    filas = _RK.tabla_competitivo(_res, _orden, _svde, piso=0, oficial=None)
    print('   %d fila(s) calculadas (la vitrina filtra en 10 ev; '
          'el pool las necesita todas)' % len(filas))
    cc = lambda n: Hc.index(n)

    # 🔴 LA IDENTIDAD SALE DEL PADRON, NO DEL NOMBRE. Ver sheet/padron.py:
    # `Lista de Raperos` tiene `Nombre`, `País` (ISO) y `Crew` en columnas
    # limpias. Deducir el pais del emoji pegado al nombre funciona hasta que
    # alguien lo escriba distinto — y ya falla en tres personas, donde el
    # padron y el emoji dicen paises diferentes.
    #
    # ⚠️ `seguro()` devuelve {} si el padron no responde, y entonces todo
    # esto cae en lo que se deducia antes. Un pipeline que se queda sin
    # pools porque una hoja nueva no contesta es peor que uno que deduce.
    from padron import seguro as _padron
    from padron import filas as _filas_pad
    PAD = _padron()
    if PAD:
        print('   padrón: %d personas, %d con país'
              % (len(_filas_pad(PAD)), sum(1 for d in _filas_pad(PAD) if d.get('cc'))))

    pool = []
    for r in filas:
        k = norm(r[cc('Rapero')])
        nom = re.sub(r'[\U0001F1E6-\U0001F1FF]', '', r[cc('Rapero')]).replace('❓', '').strip()
        _p = PAD.get(k, {})
        d = DUE.get(k, (0, 0))
        ra = RCH.get(k, (0, 0))
        score = num(r[cc('Score')])
        pool.append({
            'full': r[cc('Rapero')].strip(), 'raw': nom,
            # el padron primero; si no lo tiene, lo de siempre
            'cc': _p.get('cc') or bandera(r[cc('Rapero')]),
            'sv': _RK.cod(r[cc('Sv')].strip()),
            # 🔴 TRES CAMPOS QUE ANTES NO ESTABAN EN EL POOL. `crew` vivia
            # solo en comun/crews.py y las cartas la sacaban de ahi; los
            # otros dos son el corte de identidad de la T1 —discord_id +
            # verificado— que hoy se MIDE y todavia no filtra.
            'crew': _p.get('crew', ''),
            'discord_id': _p.get('discord_id', ''),
            'verificado': bool(_p.get('verificado')),
            'ev': int(num(r[cc('Ev')])), 'score': score,
            'conf': num(r[cc('Confianza')]),
            'E': int(num(r[cc('⚡ Eficiencia')])), 'C': int(num(r[cc('🎯 Consistencia')])),
            'Dm': int(num(r[cc('👑 Dominancia')])), 'T': int(num(r[cc('🔥 Racha')])),
            'V': int(num(r[cc('🌍 Diversidad')])),
            'wr': WR.get(k, '0%'), 'rch_act': ra[0], 'rch_max': ra[1],
            'duel_v': d[0], 'duel_t': d[1], 'duel_real': k in DUE,
            # 🔴 LOS CUATRO QUE LA CARTA PAIS PEDIA Y NADIE LE DABA.
            # `DNA` y `DIN` son ganados/jugados contra rival de tu misma
            # nacionalidad y contra el resto. Estaban en el diseño desde
            # el principio y daban `—` en las 138 porque el pool no los
            # traía; desde el 22/09 además **`dna_t` es el requisito**
            # de la carta: Dlx pidió mínimo 3 duelos nacionales.
            'dna_v': NAC[k][0], 'dna_t': NAC[k][1],
            'din_v': INT[k][0], 'din_t': INT[k][1],
            # 🤝 los CRUCES (duelos + los triples) son el requisito de la carta de País desde el 21/10/2026; DNA y DIN
            # siguen siendo sólo duelos, que es lo que la carta muestra. Ver `cruces_triples()`
            'crn_t': NAC[k][1] + TRI[k][0], 'cri_t': INT[k][1] + TRI[k][1],
            'pos': int(num(r[cc('#')])), 'total': len(filas),
            # 🔴 SIN 10 EVENTOS NO HAY LETRA, TAMPOCO ACÁ. Dlx, 23/09/2026:
            # *«sin 10 eventos no hay letra en ninguna carta»*. La Temporada
            # y la página ya la tenían; la Servidor y la País leían ESTE
            # campo, que no, así que el 27/09 todas las Servidor mostraban
            # una gema que el perfil de la misma persona no. Las dos cartas
            # ya saben dibujarse sin letra. La Competitiva no lo lee: saca
            # la suya del Score y sólo se emite con 10.
            'rango': con_puerta(next((x for x, u in UMBRAL if score >= u), 'E'),
                                int(num(r[cc('Ev')]))),
            'subrango': con_puerta(subrango(score), int(num(r[cc('Ev')]))),
            'ovr': 0, 'av': AV.get(k, ''),
        })

    oficial = _oficial()
    puestos_competitivo(pool, oficial)

    # puesto dentro del pais, del servidor y de la crew. Los tres por Score,
    # para que los tres numeros de la carta sean comparables entre si.
    # El umbral de MIN_GRUPO vale para los TRES circulos, no solo para la crew:
    # ser "1 de 1" no dice nada, sea en una crew, en un pais o en un servidor.
    # DRA tiene 1 persona y URBF 2, asi que el servidor tenia el mismo problema.
    # Los tres se calculan igual a proposito: si no, dejan de ser comparables.
    # 🔑 Y LOS TRES, SÓLO ENTRE MIEMBROS («fuera de concurso», 27/09/2026): el
    # número es de los miembros también adentro de un país, un servidor o una
    # crew. Quien no lo es queda sin número (`''`), igual que un grupo chico.
    es = (lambda d: True) if oficial is None else (lambda d: oficial(d['raw']))
    for campo, clave in [('cc', 'pais'), ('sv', 'sv')]:
        g = defaultdict(list)
        for d in pool:
            d['pos_' + clave], d['arc_' + clave] = '', 0
            if es(d):
                g[d[campo] or '??'].append(d)
        for _, v in g.items():
            v.sort(key=lambda x: -x['score'])
            for i, d in enumerate(v):
                d['pos_' + clave] = ('%d/%d' % (i + 1, len(v))
                                     if len(v) >= MIN_GRUPO else '')
                d['arc_' + clave] = round(100 * (len(v) - i) / len(v)) if len(v) >= 5 else 0

    g = defaultdict(list)
    for d in pool:
        cr = CREWS.get(norm(d['raw']))
        if cr:
            d['crew'] = cr
            d['pos_crew'] = ''
            if es(d):
                g[cr].append(d)
    for cr, v in g.items():
        v.sort(key=lambda x: -x['score'])
        for i, d in enumerate(v):
            d['pos_crew'] = '%d/%d' % (i + 1, len(v)) if len(v) >= MIN_GRUPO else ''

    # 🏷️ LOS HECHOS DE LOS TAG de la Competitiva (`tg_c`) y de la de País (`tg_p`), como campos de la fila (Dlx,
    # 14/10/2026: «crear más tags»). Las finales, los duelos uno por uno, los países de los rivales: nada de eso es de
    # esta hoja, y calculado en la carta el sello no lo vería. Después de los puestos: 🗡️ MATAGIGANTES mira las letras
    # de hoy y ⚔️ DUELISTA la Servidor de cada uno. Ver `hechos_tags()` y `sheet/hechos_tags.py`
    hechos_tags(pool)

    salida = os.path.join(RAIZ, 'datos', 'competitivo_pool.json')
    os.makedirs(os.path.dirname(salida), exist_ok=True)
    json.dump(pool, open(salida, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    from collections import Counter
    print('%d raperos' % len(pool))
    print('subrangos:', dict(Counter(d['subrango'] for d in pool)))
    print('con duelos reales: %d | con avatar: %d' %
          (sum(1 for d in pool if d['duel_real']), sum(1 for d in pool if d['av'])))
    print('->', salida)


if __name__ == '__main__':
    if '--auto' in sys.argv:
        sys.exit(1 if _self_check() else 0)
    main()
