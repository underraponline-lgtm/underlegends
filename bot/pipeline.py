# -*- coding: utf-8 -*-
"""EL CICLO ENTERO, DE UNA. Del Sheet a Discord, redibujando solo lo que cambio.

    python bot/pipeline.py            simulacro: dice que haria
    python bot/pipeline.py --correr   lo hace
    python bot/pipeline.py --correr --sin-pools   no rebaja los pools del Sheet
    python bot/pipeline.py --correr --sin-subir   dibuja y NO publica (para probar)
    python bot/pipeline.py --correr --sin-dibujar hasta el paso 2d y para
    python bot/pipeline.py --correr --solo-dibujar desde el paso 3: lo de
                                    antes ya lo hizo el trabajo `escuchar`

🔴 POR QUE EXISTE. Cada pieza de esta cadena ya estaba y **nada las
encadenaba**: rebajar los pools, dibujar, subir a R2, refrescar KV y
sellar eran cinco comandos que alguien tenia que acordarse de correr en
orden. Eso no es «se mantiene solo», es una lista de pasos en la cabeza
de una persona.

    Entrada ──> Sheet ──> pools ──> que cambio ──> caras ──┐
                                                    │  por tanda de 10:
                                                    └──> dibujar ──> R2 ──> sello
                                                                         y al final KV

⚠️ **LO CARO ES DIBUJAR, Y POR ESO EL PASO 2 ES EL QUE IMPORTA.** Una
tanda completa son ~26 minutos de Actions y hay 2.000 al mes: redibujar
todo despues de cada evento se come el 40 % del mes para que el 99 % de
las cartas salga identica. `bot/que_cambio.py` contesta **quien cambio y
que carta suya quedo vieja** —si cambio `pts`, la Temporada y nada mas—
y aca se dibuja exactamente eso.

⚠️ **UN CICLO SIN CAMBIOS TERMINA EN SEGUNDOS.** Es lo que permite
correrlo seguido: si no paso nada, lo unico que cuesta es leer el Sheet.

EL ORDEN, Y POR QUE ES ESE
---------------------------
Se trabaja **en tandas** —`POR_TANDA`, hoy 10 personas— y cada tanda
se dibuja, se sube y **se sella antes de empezar la siguiente**.

⚠️ **EL SELLO VA DESPUES DE SUBIR, NUNCA ANTES.** Al reves, una corrida
que se corta deja el sello diciendo que todo se dibujo y **los cambios
se pierden para siempre**: la proxima no ve diferencia y las cartas
viejas se quedan arriba. Es el mismo orden que
`sheet/procesar_entrada.py` usa con el contador de eventos.

⚠️ **Y SE SELLA SOLO A QUIEN SALIO BIEN.** Si de una tanda de diez
fallan dos, se sellan ocho y las otras dos vuelven a salir en la
proxima corrida.

🔴 **LAS TANDAS NO SON PROLIJIDAD: SIN ELLAS SE TRABA SOLO.** Con el
sello al final de todo, un job que muere a mitad de camino no sella
nada — y la corrida siguiente rehace lo mismo y muere en el mismo
lugar, para siempre. Medido: 1,7 min por persona, 30 de job, o sea que
arriba de 17 personas no terminaba. Y el Score sale del ranking del
pool entero, asi que el primer evento de la T1 le cambia el Score a
**todos**: la corrida grande era justo la que se trababa.

⚠️ **NADA DE ESTO FRENA POR UN CASO RARO.** Un nombre que no esta en el
padron va a la hoja `Pendientes` y la corrida sigue: un job que se cae
por una letra deja el evento sin cargar y el error en un log que nadie
lee. Ver `sheet/pendientes.py`.
"""
import glob
import hashlib
import io
import json
import os
import shutil
import subprocess
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
sys.path.insert(0, SCR)
sys.path.insert(0, BASE)
# 🔴 `sheet/` TAMBIEN, desde el 22/09. El paso 2 importa
# `construir_padron` para saber cuanta gente hay antes y despues; hasta
# hoy este modulo solo llamaba a `sheet/` por subprocess y no lo
# necesitaba.
#
# ⚠️ Y EL SIMULACRO NO HABRIA ENCONTRADO ESTO. El import vive dentro de
# la rama `correr`, que el simulacro no ejecuta: `python bot/pipeline.py`
# pasaba en verde y la corrida de verdad se caia con
# `ModuleNotFoundError` en el paso 2. Correr en seco ejercita el camino
# que no importa.
sys.path.insert(0, os.path.join(BASE, 'sheet'))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

SALIDA = os.path.join(SCR, 'salida')
# ⚠️ LAS CAMISETAS Y SU LISTA VIVEN EN `que_cambio`: el sello tiene que ver
# las mismas que se dibujan (`camisetas()`).
from que_cambio import SERVIDORES, camisetas, casa_sin_carta              # noqa: E402,F401

# Cuantas personas por tanda.
#
# 🔴 ERA 10 Y AHORA SON 40, PORQUE DIBUJAR DEJO DE COSTAR LO MISMO. El 10
# salia de «1,7 min por persona, 10 son ~17 min»; ese 1,7 eran **diez
# arranques de Chromium por persona** —la propia y nueve servidores— y no
# el dibujo. Desde que la tanda se dibuja de una sola llamada por carta,
# una persona cuesta ~13,5 s y 40 entran en ~9 min.
#
# ⚠️ EL TECHO SIGUE SIENDO EL JOB, no la memoria: 120 minutos. Se deja
# margen de sobra porque la tanda es la unidad que se **sella**, y una
# tanda que no termina no deja nada — cuanto mas grande, mas se pierde al
# cortarse. 40 es el punto donde el arranque ya no se nota (medido: 1,41
# s/persona a 20 nombres y 1,34 a 60) y la perdida por corte sigue siendo
# chica.
POR_TANDA = 40
#: ⏱️ cuánto puede tardar UN paso (`corre()`) antes de darlo por trabado. Medido el 07/10/2026: el más largo es una
#: tanda de 40 personas, ~3 min; el redibujo entero va en tandas, así que ninguna llamada sola se acerca
TOPE_PASO = 25 * 60

# 🔴 CUANTO CUESTA UNA PASADA, MEDIDO **EN ACTIONS** Y NO EN LA MAQUINA
# DE AL LADO. Y esa distincion costo una corrida de dos horas.
#
# Local, con la tanda bateada: `03_Servidor/generar.py` da 1,41 s/persona
# a 20 nombres y 1,34 a 60. Con eso el simulacro anunciaba **74 min** para
# las 319.
#
# En el runner de GitHub, medido el 22/09/2026 sobre la corrida que se
# corto por timeout: **5 tandas de 40 en ~115 min**, o sea 200 personas x
# 10 variantes = 2.000 pasadas -> **3,45 s cada una**. Dos veces y media
# mas lento, y ahi se suman la subida a R2 y un CPU mas flojo.
#
# ⚠️ EL NUMERO QUE VALE ES EL DE ACTIONS, porque la pregunta que la
# estimacion contesta es «¿entra en el job?» y el job es ese. Medirlo acá
# daba 74 min de un trabajo de 183 — y el timeout son 120.
#
# ⚠️ Y DE AHI SALE QUE UN REDIBUJO COMPLETO NO ENTRA EN UNA CORRIDA. Son
# ~3 h contra 120 min, asi que se hace en dos; por eso el sello tiene que
# sobrevivir al timeout (ver `guardar el sello` en el .yml).
SEG_POR_CARTA = 3.5

# 🔴 LAS PASADAS DE UNA TANDA VAN DE A VARIAS A LA VEZ. Eran trece
# Chromium en fila —Temporada, Competitivo, País y diez de la Servidor—
# en un runner de 4 núcleos. Medido el 24/09/2026 en el ciclo de las
# 9:09 AM ET: **27 min dibujando** 89 personas. Y ese tiempo es lo que
# la carta anda atrás del ranking: el ciclo publica el ranking al
# terminar de escuchar, y la carta nueva recién cuando esto termina.
#
# ⚠️ SE PUEDE PORQUE CADA TIPO USA SUS PROPIOS ARCHIVOS. Temporada,
# Competitivo y País escriben un temporal fijo cada una —`_tmp.html`,
# `comp.json`, `_export.html`— pero hay UNA llamada de cada una por
# tanda, así que nunca se pisan; las diez de la Servidor ya nombran su
# temporal con el PID (`03_Servidor/generar.py`) y su PNG con el
# servidor. Lo que NO se puede es partir un mismo tipo en dos llamadas.
PARALELO = max(1, min(4, os.cpu_count() or 1))
# Cuantas rutas por llamada a `subir_cartas.py`. El techo real son
# ~380 (32.768 caracteres / ~86 por ruta); 200 deja margen.
POR_SUBIDA = 200

# carta -> (script, carpeta donde deja el PNG, prefijo del archivo)
#
# 🔴 EL PREFIJO DE TEMPORADA Y COMPETITIVO ERA `''` Y ES SU NOMBRE. Los
# exportadores escriben `temporada_Agus.png` y `competitivo_Agus.png` —
# es la convencion que `bot/subir_cartas.py` parsea, `<carta>_<nombre>`—
# y aca se los buscaba como `agus.png`. O sea que `no_salieron()`
# **nunca** encontraba una de esas dos y las daba todas por fallidas.
#
# Medido en la corrida del 23/09/2026: «competitivo 40 persona(s) → 40 no
# salió» y «temporada 40 → 40 no salió», con **480 PNG** en el mismo
# informe. 400 de servidor + 40 + 40: estaban las ochenta, dibujadas y
# subidas. Lo que fallaba era la cuenta.
#
# ⚠️ Y NO ES COSMETICO: lo que `no_salieron()` marca no se sella, asi que
# esas ochenta personas volvian a la cola **en cada corrida**. Es la
# forma contraria a la de siempre —acá el contador da por MALO lo bueno—
# y el sintoma es el que se veia: corridas de dos y tres horas.
COMO = {
    'temporada':   (['01_Temporada/exportar_png.py'], '01_Temporada/salida',
                    'temporada_'),
    'competitivo': (['02_Competitivo/exportar_png.py'], '02_Competitivo/salida',
                    'competitivo_'),
    'pais':        (['04_Pais/exportar_png.py'], '04_Pais/salida', 'pais_'),
    'servidor':    (['03_Servidor/generar.py'], '03_Servidor/salida', 'sv_'),
}


def _avisar_actions(hay, personas, cartas):
    """Le dice al workflow si hace falta dibujar. Fuera de Actions, nada.

    ⚠️ POR `$GITHUB_OUTPUT` Y NO POR EL LOG. El que decide si arranca el
    job caro es el workflow; leer el log para eso es un acople que se
    rompe el día que alguien cambia una palabra del mensaje.

    ⚠️ Y SI LA VARIABLE NO ESTA, NO PASA NADA. Este módulo se corre a
    mano todos los días desde una terminal: un `KeyError` acá sería un
    fallo en el camino común por algo que sólo le importa al raro.
    """
    d = os.environ.get('GITHUB_OUTPUT')
    if not d:
        return
    try:
        with io.open(d, 'a', encoding='utf-8') as f:
            f.write('dibujar=%s\n' % ('true' if hay else 'false'))
            f.write('personas=%d\n' % personas)
            f.write('cartas=%d\n' % cartas)
    except OSError:
        pass


def corre(args, callado=True, mostrar=(), eco=False):
    """⚠️ encoding utf-8 explicito: ver el comentario de bot/rehacer.py.

    `mostrar`: pedazos de texto; las líneas de la salida que los contengan
    se imprimen aunque la llamada vaya callada. Es para el chequeo que un
    paso hace de sí mismo y que no tiene que frenar el ciclo, pero sí verse.

    `eco`: la salida se imprime entera, como sin callar, y además queda en
    `_ULTIMA_SALIDA[0]` para que el paso lea un número de ahí (el mapa en
    vivo cuenta así las preguntas de ✅ Decidir).
    """
    # ⏱️ CON TOPE (07/10/2026). La corrida de las 2:37 PM ET se quedó dos horas bajando Chromium, sin un error, y como
    # `dibujar` va de a uno, las tres de atrás se cancelaron en la cola. Ningún paso tarda hoy más de 10 min —una tanda
    # de 40 personas son ~3—: uno trabado cuesta `TOPE_PASO`, se cuenta como falla y el ciclo sigue con el próximo
    try:
        r = subprocess.run([sys.executable] + args, cwd=BASE,
                           capture_output=callado or eco, text=True,
                           encoding='utf-8', errors='replace', timeout=TOPE_PASO)
    except subprocess.TimeoutExpired:
        print('      🔴 se trabó: %s pasó los %d min y se cortó; el ciclo sigue'
              % (' '.join(args[:2]), TOPE_PASO // 60))
        _marcar_falla(args)
        return False
    if eco:
        sys.stdout.write(r.stdout or '')
        sys.stdout.write(r.stderr or '')
        sys.stdout.flush()
        _ULTIMA_SALIDA[0] = r.stdout or ''
    if r.returncode:
        _marcar_falla(args)
    # 🗄️ Y LO DE SACAR EL SHEET SE VE SIEMPRE (11/11/2026): la comparación de cada lector con su archivo de `datos/`
    # («🗄️ … desde datos/», o lo que dio distinto) es la prueba de que se puede apagar el Sheet, y los pools y el
    # padrón corrían callados: un «DISTINTO» ahí no lo habría visto nadie. Ver `sheet/espejo_t1.py`
    if callado:
        mostrar = tuple(mostrar) + ('desde datos/', 'DISTINTO del Sheet', 'no coincide con datos/',
                                    'pedidos al Sheet', 'escritas en datos/', 'no sé escribir')
        for l in (r.stdout or '').splitlines():
            if any(m in l for m in mostrar):
                print('      %s' % l.strip())
    # 🔴 CON LA SALIDA A LA VISTA, UNA FALLA NO SE ANUNCIABA. El 25/09/2026
    # `rankings.py --escribir` salió con 1 desde las 2:22 PM ET —«No escribo
    # sin respaldo»— y el paso siguió como si nada: el renglón estaba en el
    # log, entre cuarenta más, sin nada que lo marcara.
    if r.returncode and not callado:
        print('      ⚠️ falló: %s (salió con %d)' % (' '.join(args[:2]), r.returncode))
    if r.returncode and callado:
        ultima = (r.stderr or r.stdout or '').strip().splitlines()
        print('      ⚠️ falló: %s' % ' '.join(args[:2]))
        # 🔴 EL ERROR SOLO NO DICE DÓNDE. Hasta el 24/09/2026 esto imprimía
        # la última línea, cortada a 110 caracteres, y el log del ciclo de
        # las 6:52 AM ET del 24/09 decía «APIError: [429]: Quota exceeded»
        # sin decir qué llamada: hubo que deducirla leyendo el builder. La
        # última línea `File "…", line N` del traceback es la que la
        # nombra, y cuesta una línea más en el log.
        donde = [l for l in ultima if l.strip().startswith('File "')]
        if donde:
            print('         %s' % donde[-1].strip()[:150])
        if ultima:
            print('         %s' % ultima[-1][:200])
    return r.returncode == 0


def paso(n, que):
    # ⚠️ `%s` y no `%d`: hay un paso «1b». Se agrego entre el 1 y el 2 y
    # renumerar los seis siguientes habria ensuciado el diff con ruido que
    # esconde el cambio de verdad.
    _abrir_paso(n, que)
    print('\n── %s · %s' % (n, que))


# 🗺️ LO QUE LEE EL MAPA EN VIVO (`bot/paginas/mapa.html`). Dlx, 29/09/2026:
# «1. C» — el mapa de la Liga, también en vivo y sólo para él. Cada trabajo
# deja su foto en `datos/estado_<trabajo>.json`: qué pasos corrió, cuánto
# tardó cada uno, cuáles fallaron y las cuotas del plan gratis a esa hora.
# La página lo baja del repo público: no gasta KV ni pasa por el Worker.
#
# ⚠️ SIN NOMBRES NI IDS: el repo es público. Van pasos, segundos, conteos y
# el nombre del último evento, que ya está en `datos/llaves_t1.json`.
#
# ⚠️ Y NUNCA TUMBA EL CICLO: si algo de esto falla, se avisa y se sigue.
_ESTADO = {'t0': time.time(), 'pasos': {}, 'orden': [], 'abierto': None,
           'fallas': [], 'decidir': None}
_ULTIMA_SALIDA = ['']


def _cerrar_paso():
    n = _ESTADO['abierto']
    if n is not None:
        p = _ESTADO['pasos'][n]
        p['s'] = round(p.get('s', 0) + time.time() - p.pop('_t', time.time()), 1)
        _ESTADO['abierto'] = None


def _abrir_paso(n, que):
    """Un paso que vuelve —las tandas del 5— suma su tiempo al mismo."""
    _cerrar_paso()
    n = str(n)
    if n not in _ESTADO['pasos']:
        _ESTADO['pasos'][n] = {'n': n, 'que': que, 'ok': True}
        _ESTADO['orden'].append(n)
    _ESTADO['pasos'][n]['_t'] = time.time()
    _ESTADO['abierto'] = n


def _marcar_falla(args):
    n = _ESTADO['abierto']
    if n is not None:
        _ESTADO['pasos'][n]['ok'] = False
    if len(_ESTADO['fallas']) < 20:
        _ESTADO['fallas'].append({'paso': n, 'que': ' '.join(args[:2])})


def _ultimo_evento():
    """El evento procesado más nuevo, de `datos/llaves_t1.json`, o `None`."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'llaves_t1.json'), encoding='utf-8') as f:
            ll = json.load(f) or {}
        n = max((k for k in ll if str(k).isdigit()), key=int)
        e = ll[n] or {}
        return {'n': n, 'nombre': e.get('nombre') or '', 'sv': e.get('sv') or '',
                'dia': e.get('dia') or ''}
    except (OSError, ValueError, KeyError, TypeError):
        return None


def _estado_final(codigo, destino=None, cuotas=True):
    """Escribe `datos/estado_<trabajo>.json`. Sólo en una corrida de verdad
    (`--correr` con `--sin-dibujar` o `--solo-dibujar`), o en `destino`."""
    try:
        trabajo = ('dibujar' if '--solo-dibujar' in sys.argv else
                   'escuchar' if '--sin-dibujar' in sys.argv else None)
        if destino is None and ('--correr' not in sys.argv or trabajo is None):
            return None
        _cerrar_paso()
        p = destino or os.path.join(BASE, 'datos', 'estado_%s.json' % trabajo)
        viejo = {}
        try:
            with io.open(p, encoding='utf-8') as f:
                viejo = json.load(f) or {}
        except (OSError, ValueError):
            pass
        if not isinstance(codigo, int):
            codigo = 0 if codigo is None else 1
        out = {'v': 1, 'cuando': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
               'trabajo': trabajo or 'prueba', 'codigo': codigo,
               'dur_s': round(time.time() - _ESTADO['t0'], 1),
               'pasos': [{k: v for k, v in _ESTADO['pasos'][n].items()
                          if not k.startswith('_')} for n in _ESTADO['orden']],
               'fallas': _ESTADO['fallas']}
        # lo que esta corrida no midió sigue valiendo: si ✅ Decidir no se
        # repintó es porque no cambió
        dec = _ESTADO['decidir'] if _ESTADO['decidir'] is not None else viejo.get('decidir')
        if dec is not None:
            out['decidir'] = dec
        ev = _ultimo_evento()
        if ev:
            out['ultimo_evento'] = ev
        # quién vuelve a jugar un segundo evento: lo mide `rankings.py` en el
        # paso 1c (`rankings.RETENCION`); si esta corrida no lo midió, sigue
        # valiendo el de la anterior
        try:
            with io.open(os.path.join(BASE, '.cache', 'retencion.json'), encoding='utf-8') as f:
                ret = json.load(f)
        except (OSError, ValueError):
            ret = viejo.get('retencion')
        if ret:
            out['retencion'] = ret
        if cuotas:
            q = {}
            try:
                from subir_cartas import sesion
                from cuotas import kv_hoy, worker_24h, r2_total, objeto_hoy, cpu_24h
                s = sesion()
                kv = kv_hoy(s)
                if kv:
                    q['kv'] = {'write': kv.get('write', 0), 'read': kv.get('read', 0)}
                # el objeto: filas leídas y escritas, y pedidos (lo mira el Dashboard)
                ob = objeto_hoy(s)
                if ob:
                    q['objeto'] = ob
                w = worker_24h(s)
                if w:
                    # 🧮 y cuánto pasó los 10 ms, el Worker aparte del objeto (`cpu_24h()`, 25/10/2026)
                    c = cpu_24h(s)
                    q['worker'] = dict(w, **({'cpu': c} if c else {}))
                # R2 cuesta ~9 pedidos: como mucho cada 12 h
                r2 = (viejo.get('cuotas') or {}).get('r2')
                if not r2 or time.time() - (r2.get('ts') or 0) > 12 * 3600:
                    nuevo = r2_total(s)
                    if nuevo:
                        r2 = dict(nuevo, ts=int(time.time()))
                if r2:
                    q['r2'] = r2
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ el estado del mapa va sin cuotas: %s' % str(e)[:120])
            if q:
                out['cuotas'] = q
        with io.open(p, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
        print('   🗺️ estado para el mapa en vivo: %s (%d pasos, %d fallas)'
              % (os.path.relpath(p, BASE), len(out['pasos']), len(out['fallas'])))
        return out
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no pude escribir el estado del mapa: %s' % str(e)[:120])
        return None


def _pool(nombre):
    """Cuántas personas tiene ese pool ahora. `[]` si no está."""
    p = os.path.join(BASE, 'datos', '%s_pool.json' % nombre)
    if not os.path.exists(p):
        return []
    try:
        with io.open(p, encoding='utf-8') as f:
            return json.load(f)
    except (ValueError, OSError):
        return []


# El navegador vive en `bot/navegador.py` desde el 24/09/2026: el paso 5b
# lo bajaba en toda corrida y la regla de «sólo si hay que dibujar» se
# rompió teniéndola acá. Ver su docstring.
from navegador import hace_falta as hace_falta_el_navegador  # noqa: E402


_ESPEJO_HECHO = [False]
#: ¿bajaron TODAS las caras? Lo mira el paso 5b antes de sellar Bloqueadas.
_CARAS_COMPLETAS = [False]


def bajar_las_caras():
    """El espejo de R2 a `comun/fotos/<temporada>/`. Idempotente.

    🔴 SE LLAMA DESDE LOS DOS CAMINOS QUE DIBUJAN, y hasta hoy había uno
    solo. Estaba escrito como paso 4, o sea **después** del `return 0` de
    «nada cambió» — que era correcto mientras lo único que se dibujaba
    fueran las cuatro cartas.

    ⚠️ LO ROMPÍ YO AL AGREGAR EL PASO 5b. Las Bloqueadas se rehacen
    **también** cuando el ciclo dice «nada cambió», y eso pasa antes del
    paso 4: la Bloqueada **lleva foto** —«la foto va apagada y detrás del
    velo», dice `CLAUDE.md`— así que se redibujaba sin espejo y la cara
    salía de `_avatares/`, que tiene 110 contra las 112 de R2. Dos
    personas perdiendo su cara, en silencio, sólo en los días tranquilos.

    La precondición es **dibujar**, no «ser el paso 4». Por eso ahora la
    pide quien dibuja.

    ⚠️ IDEMPOTENTE Y BARATO LA SEGUNDA VEZ: `fotos.espejo()` saltea lo que
    ya está con el tamaño correcto, y la bandera de acá evita hasta el
    listado de R2. Un runner limpio lo paga una vez por corrida.
    """
    if _ESPEJO_HECHO[0]:
        return
    try:
        sys.path.insert(0, SCR)
        import fotos as FT
        import requests as _rq
        _s = _rq.Session()
        _s.headers['Authorization'] = 'Bearer ' + FT.env('CLOUDFLARE_API_TOKEN')
        FT.espejo(_s)
        _ESPEJO_HECHO[0] = True
        _CARAS_COMPLETAS[0] = not getattr(FT.espejo, 'malas', 0)
    except Exception as e:                               # noqa: BLE001
        print('      ⚠️ sin espejo (%s): dibujo con lo que haya en el repo'
              % str(e)[:70])


def no_salieron(carta, quienes, corte, camis=None):
    """[(quien, que)] de lo que esa carta NO dejo en disco recien dibujado.

    🔴 HACE FALTA PORQUE AHORA SE DIBUJA DE A MUCHOS. Con una llamada por
    persona, el `returncode` alcanzaba: si fallaba, fallaba esa. Con diez
    nombres adentro de una llamada, que a uno no le salga la carta **no
    cambia el codigo de salida** — el generador termina bien igual.

    ⚠️ Y EL MTIME, NO EL NOMBRE. La carta vieja de la misma persona se
    llama igual que la nueva; lo unico que las separa es cuando se
    escribio. Es el bug que tenian `generar_todas`, `tanda_servidores` y
    `subir_cartas` el 20/09.
    """
    from comun.claves import clave as CL
    _script, carpeta, pref = COMO[carta]
    d = os.path.join(BASE, carpeta)
    falta = []
    base = [('', pref)]
    todas = [(sv, 'sv-%s_' % sv.lower()) for sv in SERVIDORES]
    # ⚠️ SE PRUEBAN LAS DOS GRAFIAS, y no por las dudas: los
    # exportadores no coinciden. Servidor escribe la **clave**
    # (`sv_bloody.png`) y Temporada y Competitivo el nombre **tal cual**
    # (`temporada_Agus.png`). Pedir una sola forma es elegir cuál de los
    # dos se cuenta mal, que es exactamente lo que pasaba.
    for quien in quienes:
        # ⚠️ LAS CAMISETAS QUE SE PIDIERON, NO LAS NUEVE: ver `camisetas()`
        esperados = base
        if carta == 'servidor':
            suyas = set((camis or {}).get(quien, SERVIDORES))
            esperados = base + [(sv, p) for sv, p in todas if sv in suyas]
        for sv, p in esperados:
            hay = False
            for n in (CL(quien), str(quien).replace('/', '').replace('\\', '')):
                f = os.path.join(d, '%s%s.png' % (p, n))
                if os.path.exists(f) and os.path.getmtime(f) >= corte:
                    hay = True
                    break
            if not hay:
                falta.append((quien, carta if not sv else 'sv-%s' % sv.lower()))
    return falta


def camiseta_como_propia(prestadas):
    """🏠 Copia a `sv_<clave>.png` la camiseta de quien vive en un servidor sin carta (`casa_sin_carta()`), que es lo que
    sube como su `servidor`. Con `copy2`: guarda la fecha de la camiseta, así que si no salió en esta tanda `no_salieron()` la
    sigue viendo como vieja."""
    from comun.claves import clave as CL
    _script, carpeta, pref = COMO['servidor']
    d = os.path.join(BASE, carpeta)
    for quien, sv in prestadas.items():
        for n in (CL(quien), str(quien)) if sv else ():
            f = os.path.join(d, 'sv-%s_%s.png' % (sv.lower(), n))
            if os.path.exists(f):
                shutil.copy2(f, os.path.join(d, '%s%s.png' % (pref, n)))
                break


def rehacer_bloqueadas():
    """Redibuja y sube las Bloqueadas cuyo contenido cambio. Devuelve cuantas.

    🔴 NO ESTABAN EN EL CICLO, Y SON LA UNICA CARTA CUYO CONTENIDO ES UN
    CONTADOR. «2/3 DUELOS NACIONALES» cambia cada vez que la persona
    compite y el nombre del archivo no, asi que se dibujaban a mano una vez
    y se quedaban con el numero de ese dia. Durante una prueba de tres dias
    esa es la carta que mas se mueve y era la unica que no se movia.

    ⚠️ TIENE SU PROPIO SELLO, aparte del de las otras cuatro. El de
    `que_cambio.py` es por persona y por carta sobre los cuatro
    generadores; este es el hash del HTML de cada Bloqueada, que tapa el
    dato y el dibujo juntos. Ver `bloqueadas._sello_de()`.

    ⚠️ Y SE LLAMA TAMBIEN CUANDO EL CICLO DICE «NADA CAMBIO». Una
    Bloqueada puede moverse sin que se mueva ninguna carta: quien pasa de
    1/3 a 2/3 duelos nacionales **sigue sin** carta de Pais, asi que no
    hay carta que redibujar y el contador cambio igual. Colgarla del `if
    subidas` la habria dejado congelada justo en los dias tranquilos.

    ⚠️ NO CORTA LA CORRIDA SI FALLA. Quedarse sin Bloqueadas frescas es
    peor que nada y muchisimo mejor que abortar despues de haber dibujado.
    """
    paso('5b', 'las Bloqueadas')
    # 🔴 LAS CARAS PRIMERO. La Bloqueada lleva foto —y desde el 24/09/2026
    # la foto entra en su SELLO—, y este paso corre también en la rama de
    # «nada cambió», que es anterior al paso 4. Ver `bajar_las_caras()`.
    #
    # ⚠️ EL NAVEGADOR NO: lo pide `bloqueadas.py` recién cuando sabe que
    # hay algo que dibujar. Pedirlo acá lo bajaba en toda corrida quieta.
    bajar_las_caras()
    # 🔴 SIN TODAS LAS CARAS NO SE SELLA. La foto entra en el sello: con el
    # espejo a medias, quien no tiene su foto acá se re-sellaría con la
    # inicial y se redibujaría —y en la corrida siguiente, al volver la
    # foto, otra vez—. Saltear una vuelta es gratis; dibujar 1.214 dos
    # veces, no.
    if not _CARAS_COMPLETAS[0]:
        print('      ⚠️ faltan caras del espejo: no toco las Bloqueadas en '
              'esta corrida')
        return 0
    try:
        sys.path.insert(0, SCR)
        import bloqueadas as BQ
        antes = len(BQ.sellos_viejos())
        # 🔴 EL CORTE SE TOMA ANTES, Y NO ES OPCIONAL. La carpeta ya
        # tenía **1.413 PNG** de corridas a mano anteriores —nunca se
        # limpiaba, porque este paso no existía—, así que un `glob` de
        # todo habría subido 1.419 archivos cada vez que cambiara uno.
        #
        # ⚠️ Es la misma forma que este repo documenta tres veces
        # —«contar lo que hay en disco no es contar lo que salió»— y la
        # escribí de nuevo acá al montar el paso. El nombre del archivo
        # no distingue la Bloqueada de hoy de la de anteayer; el mtime sí.
        # 2 s de margen entre `time.time()` y el mtime del filesystem.
        corte = time.time() - 2
        ok = corre(['bot/bloqueadas.py', '--generar'], callado=False)
        if not ok:
            print('      ⚠️ falló: sigo con las que ya están arriba')
            return 0
        todas = sorted(glob.glob(os.path.join(BQ.SALIDA, '*.png')))
        nuevas = [f for f in todas if os.path.getmtime(f) >= corte]
        if len(todas) != len(nuevas):
            print('      (%d archivo(s) de antes en la carpeta, no se suben)'
                  % (len(todas) - len(nuevas)))
        if not nuevas:
            print('      nada cambió')
            # ⚠️ Igual se limpia: la carpeta es un intermedio y dejar las
            # sobras es lo que la hizo llegar a 1.413.
            for f in todas:
                try:
                    os.remove(f)
                except OSError:
                    pass
            return 0
        for i in range(0, len(nuevas), 200):
            corre(['bot/subir_cartas.py'] + nuevas[i:i + 200])
        # ⚠️ SE BORRA `todas`, NO SÓLO LO QUE SE SUBIÓ. La carpeta es un
        # intermedio —R2 es la copia que importa— y dejar las sobras es
        # exactamente cómo llegó a tener 1.413 archivos.
        for f in todas:
            try:
                os.remove(f)
            except OSError:
                pass
        print('      %d Bloqueada(s) redibujada(s) y subida(s)  '
              '(%d selladas antes)' % (len(nuevas), antes))
        return len(nuevas)
    except Exception as e:                               # noqa: BLE001
        print('      ⚠️ las Bloqueadas no se pudieron rehacer (%s)'
              % str(e)[:70])
        return 0


#: 🔴 cuántas corridas seguidas puede fallar el lector de llaves antes de avisarle a Dlx. Ver `lector_seguidas()`
LECTOR_SEGUIDAS = 2


def lector_seguidas(codigo, ultima=(), al=None):
    """Cuenta las corridas seguidas en que falló el lector de llaves (`cuenta:lector` en `datos/alertas.json`, que va
    al repo). Con `LECTOR_SEGUIDAS` o más, DM a Dlx (`alertar.alertar()`, que se calla 6 h); cuando vuelve a andar, UNO
    de que volvió. `al` es el módulo `alertar` (el self-check pasa uno de mentira). Devuelve cuántas van."""
    if al is None:
        import alertar as al
    d = al._leer()
    n = int((d.get('cuenta:lector') or {}).get('n') or 0)
    if not codigo:
        if n:
            d.pop('cuenta:lector', None)
            al._guardar(d)
            al.resuelto('lector', '**El lector de llaves volvió a cargar eventos**, después de %d corrida(s) sin poder.' % n)
        return 0
    n += 1
    motivo = ' '.join(str(x).strip() for x in ultima or () if str(x).strip())[:200]
    d['cuenta:lector'] = {'n': n, 't': al._ahora().isoformat(), 'motivo': motivo}
    al._guardar(d)
    if n >= LECTOR_SEGUIDAS:
        al.alertar('lector', '**El lector de llaves falló %d corridas seguidas**: no se está cargando ningún evento. '
                             'El motivo: %s' % (n, motivo or '—'))
    return n


def _lo_barato(correr):
    """Los pasos 1 a 2d: de Discord y el Sheet a los pools y la web.

    Son segundos y no necesitan navegador; lo caro empieza en el 3. Vive
    aparte para que el trabajo `dibujar` pueda saltearlo: ver
    `--solo-dibujar` en `main()`. Devuelve un código de salida si hay
    que cortar el ciclo, o `None` para seguir.
    """
    # ── 1 · las llaves que haya cargadas ────────────────────────────
    # 🔴 EL BOTON QUE NUNCA CORRIO. El paso 5 de la hoja `Entrada` manda a
    # apretar un menu del Apps Script, y ese menu **no se ejecuto una sola
    # vez**: el `Log` del Operativo dice `Total entradas 0` y por eso
    # `Resultados` y `1v1` tienen 2 filas —la cabecera— despues de 348
    # eventos, con `Eventos Procesados` en 352. La fila 8 de la propia
    # hoja ya lo avisa: «el boton viejo NO procesa».
    #
    # El procesamiento existe y anda: `sheet/motor.py` +
    # `procesar_entrada.py`, en Python, que es lo que ya corre acá todos
    # los dias. Lo unico que faltaba era llamarlo.
    #
    # ⚠️ VA ANTES DE LOS POOLS, y el orden no es cosmetico: procesar una
    # llave cambia los puntos, y los pools se rebajan del Sheet. Al reves,
    # el evento entra hoy y las cartas se enteran manana.
    #
    # ⚠️ NO FRENA EL CICLO SI FALLA. Un nombre raro o una fila mal pegada
    # no puede dejar sin redibujar a las 138: lo dudoso va a `Pendientes`
    # —ver `sheet/pendientes.py`— y el ciclo sigue. Y con la hoja vacia es
    # un no-op que sale en un segundo.
    # ── 0 · el arranque de la temporada: la fase de prueba se borra ──
    #
    # 🔑 Dlx, 25/09/2026: «Se borra». Una vez, en la primera corrida desde
    # las 00:00 ET del arranque (`comun/temporada.toca_arranque()`): las
    # hojas crudas del Operativo se archivan como «… · prueba» y se vacían
    # (`sheet/resetear.py --prueba`), y las llaves de la página arrancan de
    # cero. `INICIO` ya cambió solo, así que las llaves de la prueba no
    # vuelven a entrar.
    #
    # ⚠️ VA ANTES DEL PASO 1: si no, esta misma corrida procesaría lo que
    # quedó en `Entrada` como si fuera de la temporada.
    #
    # ⚠️ SI FALLA, EL CICLO NO SIGUE: procesar sobre hojas a medio vaciar
    # mezclaría la prueba con la temporada. Se reintenta en la próxima.
    reseteo = False
    from comun import temporada as _TMP
    if _TMP.toca_arranque():
        paso(0, 'arranca la %s: la fase de prueba se archiva y se vacía' % _TMP.SELLO)
        # 🗄️ DESDE EL 12/11/2026 LOS NÚMEROS VIVEN EN datos/ (sacar el Sheet): no hay hojas del Operativo que archivar
        # ni vaciar. La temporada nueva arranca con sus propios archivos, armados al cambiar `ACTUAL`
        # (`espejo_t1.py --nueva-temporada`), y los de la anterior quedan como su archivo. Ir al Sheet acá, además,
        # frenaría el ciclo entero el día que la credencial ya no esté
        try:
            import espejo_t1 as _EJ0
            sin_sheet0 = 'Resultados' in _EJ0.SIN_SHEET
        except Exception:                                # noqa: BLE001
            sin_sheet0 = False
        if not correr:
            print('      %s' % ('los números ya arrancan en sus archivos de datos/: no hay hojas que vaciar' if sin_sheet0
                                else 'correría sheet/resetear.py --prueba --aplicar'))
        else:
            if sin_sheet0:
                print('      🗄️ los números viven en datos/: la %s arranca con sus archivos, no hay hojas que vaciar'
                      % _TMP.SELLO)
                ok0 = True
            else:
                ok0 = corre(['sheet/resetear.py', '--prueba', '--aplicar'], callado=False)
            if not ok0:
                print('\n   🔴 no pude archivar la fase de prueba: no sigo (se reintenta '
                      'en la próxima corrida)\n')
                # ⚠️ `alertar` Y NO `dm`: se reintenta cada media hora, y un DM
                # por intento era una pared (revisión del 25/09/2026)
                try:
                    import alertar as _AL
                    _AL.alertar('arranque', '**No pude arrancar la %s**: archivar la fase de '
                                'prueba falló. El ciclo no procesa nada hasta que ande; se '
                                'reintenta cada media hora.' % _TMP.SELLO)
                except Exception:                        # noqa: BLE001
                    pass
                return 1
            # las llaves de la página: las de la prueba quedan en el historial de git
            for _n in ('llaves_t1.json', 'llaves_links.json'):
                with io.open(os.path.join(BASE, 'datos', _n), 'w', encoding='utf-8',
                             newline='\n') as _f:
                    _f.write('{}\n')
            _TMP.anotar_arranque()
            reseteo = True
            try:
                import alertar as _AL
                _txt = (('**Arrancó la %s.** La temporada anterior quedó en sus archivos de `datos/` y todo '
                         'arranca de cero: rankings, puntos y llaves. Las tarjetas se redibujan solas.' % _TMP.SELLO)
                        if sin_sheet0 else
                        ('**Arrancó la %s.** La fase de prueba quedó archivada en las pestañas '
                         '«· prueba» del Operativo y todo arranca de cero: rankings, puntos y '
                         'llaves. Las tarjetas se redibujan solas.' % _TMP.SELLO))
                # si antes había fallado, el «volvió» ya dice que arrancó
                if not _AL.resuelto('arranque', _txt):
                    _AL.dm('🧹 ' + _txt)
            except Exception:                            # noqa: BLE001
                pass

    # ── 0b · los multiplicadores de la semana ──────────────────────
    #
    # 🔑 Dlx, 27/09/2026: «cada semana haya un multiplicador de puntos… desde
    # ya». Sortea una vez por semana (lunes 11 AM ET) y lo guarda; va ANTES de
    # las vitrinas (1c), que multiplican los Puntos de la Temporada con esto.
    # Ver `bot/multiplicadores.py`.
    #
    # ⚠️ NUNCA FRENA EL CICLO: sin sorteo nuevo, las vitrinas usan lo guardado.
    if correr:
        # 📇 los nombres de Discord de la gente de la Lista, guardados en el Operativo: el organizador de la semana los
        # necesita y el 1b, que los trae de Discord, va después (pasada del 19/10/2026; ver `bot/apodos_sheet.py`)
        paso('0a', 'los nombres de Discord de la Lista, de KV')
        if not corre(['bot/apodos_sheet.py', '--traer'], callado=False):
            print('      ⚠️ sin los nombres de Discord: el organizador de la semana sale sin ellos')
        # 👥 las crews que arma la gente (19/10/2026, `bot/crews_vivas.py`): del objeto a `datos/crews.json`, ANTES de
        # todo lo que dibuja —`comun/crews.py` lee el archivo al importarse—. Sin red o sin sembrar, quedan las de antes
        paso('0a2', 'las crews, del objeto')
        # 🪪 antes, quién de las crews no está verificado (Dlx, 19/10/2026: «darles 7 días pero mencionarles en el sv
        # más activo q están»): el objeto lo marca, le pasa la crew al primer verificado y lo menciona una vez; con los
        # verificados y el padrón de la corrida anterior (1b y 2 van después). Nunca frena el ciclo
        corre(['bot/crews_verificar.py'], callado=False)
        if not corre(['bot/crews_vivas.py'], callado=False):
            print('      ⚠️ no pude bajar las crews: quedan las de antes')
        # 🗳️ y a quién votó el público en el bot en vivo, para el TAG 🗳️ FAVORITO DEL PÚBLICO (`bot/hechos_vivo.py`):
        # antes de los pools (paso 2), que arman los TAGs
        corre(['bot/hechos_vivo.py'], callado=False)
        paso('0b', 'los multiplicadores de la semana')
        if not corre(['bot/multiplicadores.py', '--aplicar'], callado=False):
            print('      ⚠️ no pude sortear los multiplicadores: quedan los que había')

    # ── 0c · lo que Dlx corrigió desde un reporte ──────────────────
    #
    # 🔑 Dlx, 13/10/2026, a los reportes de las llaves (*«¿qué acciones puedo
    # hacer acá?»* → *«Sí, todas»*): desde el Dashboard elige de quién era un
    # nombre o quién ganó una batalla, y esto lo aplica. VA ANTES DEL LECTOR:
    # la regla queda en `datos/decisiones.json` y el lector (paso 1) ya la usa
    # al releer la llave, así las vitrinas de ESTA corrida salen corregidas.
    # Ver `bot/reportes.py` (`corregir()`).
    #
    # ⚠️ NUNCA FRENA EL CICLO: lo que no se pudo vuelve como «no pude».
    if correr:
        paso('0c', 'lo corregido desde los reportes')
        if not corre(['bot/reportes.py', '--corregir', '--aplicar'], callado=False):
            print('      ⚠️ no pude aplicar las correcciones: quedan para la próxima corrida')

    # ⚠️ LA LLAVE PAGADA DE CADA EVENTO, ANTES DE LEER (01/12/2026): después de procesar se compara con la de ahora para
    # avisar la que cambió después de pagarla (`bot/llaves_cambiadas.py`). En `.cache/`, que no se commitea
    llaves_antes = os.path.join(BASE, '.cache', 'llaves_t1_antes.json')
    try:
        os.makedirs(os.path.dirname(llaves_antes), exist_ok=True)
        shutil.copyfile(os.path.join(BASE, 'datos', 'llaves_t1.json'), llaves_antes)
    except OSError as e:
        print('      ⚠️ no pude copiar las llaves pagadas (%s): no se avisan las que cambien' % str(e)[:60])
        llaves_antes = None

    paso(1, 'las llaves cargadas, al buzón (datos/entrada_buzon.json)')
    # ✅ EL LECTOR **YA ESCRIBE**, desde el 22/09/2026. Dlx: «pongamos
    # esto a prueba, estos 3 dias pongamos a prueba FFA, quiero ver si
    # logras captar todo».
    #
    # Lo que lo frenaba era que cargaria eventos de la pre en hojas que
    # el reset iba a limpiar. El reset ya esta hecho — y lo que impide
    # que las 25 llaves de la pre vuelvan a entrar **no es el reset**,
    # es `llaves_a_entrada.de_esta_temporada()`, que descarta todo lo
    # publicado antes de `comun/temporada.INICIO`. Sin ese corte la
    # primera corrida repoblaria las hojas recien vaciadas, y no
    # fallando: funcionando.
    #
    # ⚠️ SIGUE SIN ESCRIBIR EN EL SIMULACRO. `--aplicar` va solo con
    # `--correr`, asi que `python bot/pipeline.py` a secas sigue siendo
    # seguro de correr en cualquier momento.
    #
    # ⚠️ Y CORRERLO DE VERDAD FUE LO QUE ENCONTRO TRES BUGS de esta
    # tanda: una ruta de Windows clavada, `numpy` sin declarar, y un
    # `--aplicar` que mandaba 9 columnas a una hoja de 11. Los tres
    # pasan la lectura del diff.
    #
    # ⚠️ NO PUEDE TUMBAR EL CICLO: si Discord no contesta o el parser
    # revienta, se avisa y se sigue a dibujar, que es lo que de verdad
    # tiene que pasar todas las noches.
    try:
        cmd = [sys.executable, 'bot/llaves_a_entrada.py']
        if correr:
            cmd.append('--aplicar')
        r = subprocess.run(cmd,
                           cwd=BASE, capture_output=True, text=True,
                           encoding='utf-8', errors='replace', timeout=600)
        # ⚠️ se filtran las lineas de resumen, no los encabezados: un
        # titulo sin su contenido debajo se lee como que algo se perdio.
        for l in (r.stdout or '').splitlines():
            s = l.strip()
            if s.startswith('--') or s.startswith('('):
                continue
            # ⚠️ '🆕' TAMBIÉN: el servidor nuevo es el MOTIVO de un barrido
            # completo, y sin su línea el resumen decía «barrido completo ·
            # 177 canales» sin decir por qué. Pasó con Snake Rap el 24/09.
            # 🏁 Y LAS PREGUNTAS AL ORGANIZADOR (17/11/2026): «le pregunté», «sin permiso, se lo pregunté al staff»,
            # «Discord dijo 403», «no cuenta». Se filtraban todas, así que de 11 preguntas que no se pudieron
            # publicar en una semana el log del ciclo no decía ninguna
            if any(x in s for x in ('llave(s)', 'fila(s)', 'evento(s)',
                                    'canal(es)', '🆕', '🏁', '🛡️', '🗑️', '⏳',
                                    '⚠️ preguntas', '⚠️ finales')):
                print('      %s' % s[:110])
        if r.returncode:
            # 🔴 Y SE IMPRIME EL MOTIVO, QUE ANTES SE TIRABA. Esto decía
            # sólo «salió con 1» y mandaba el stderr a la basura, o sea
            # que informaba **que** algo falló y escondía **qué**. El
            # lector tiene un `sys.exit('...')` con mensaje —el guardián
            # de ancho de `Entrada`, que no escribe nada si la hoja ganó
            # o perdió una columna— y ese mensaje es exactamente el que
            # no llegaba.
            #
            # ⚠️ Un aviso que no se puede accionar es ruido, y el ruido
            # de todos los días entrena a no mirar. Es la misma forma que
            # las 188 alarmas falsas del `audit` del repo de sync.
            print('      ⚠️ el lector salió con %d (no frena el ciclo)'
                  % r.returncode)
            for l in (r.stderr or '').strip().splitlines()[-6:]:
                if l.strip():
                    print('         %s' % l.strip()[:96])
        # 🔴 Y SI FALLA DOS CORRIDAS SEGUIDAS, A DLX (09/11/2026). Del 07/11 al 09/11 falló en todas —el Operativo llegó
        # al tope de celdas y no se podía escribir `Entrada`: ver `escribir.Hoja.recortar()`— y no se cargó ningún
        # evento sin que nadie se enterara: esta línea lo decía en un log que no mira nadie. Una sola falla puede ser
        # un tropiezo de Sheets; dos seguidas, no. ⚠️ Nunca frena el ciclo
        try:
            lector_seguidas(r.returncode, (r.stderr or '').strip().splitlines()[-1:])
        except Exception as e:                           # noqa: BLE001
            print('      ⚠️ no pude contar las fallas del lector (%s)' % str(e)[:60])
    except Exception as e:                               # noqa: BLE001
        print('      ⚠️ el lector no pudo correr (%s): sigo'
              % str(e)[:60])

    # 🔴 `--limpiar` NO ES OPCIONAL EN EL CICLO, Y SIN EL LOS DUELOS SE
    # DUPLICAN CADA HORA. El lector **agrega** a `Entrada`
    # (`Hoja.agregar()`), asi que cada corrida vuelve a pegar las mismas
    # llaves que Discord sigue mostrando. `resultados.guardar()` es
    # idempotente y deja `Resultados` igual —por eso no se veia— pero
    # `1v1` no: medido el 23/09/2026, el evento #350 paso de **7 duelos
    # a 14** entre dos corridas seguidas, y las batallas leidas de 29 a
    # 42. Un error que se compone, en silencio, una vez por hora.
    #
    # ⚠️ VACIAR ES SEGURO: `--limpiar` corre **despues** de verificar
    # leyendo que la escritura quedo, y la copia cruda queda siempre en
    # `datos/entrada_<fecha>.json`. Ademas la fuente de verdad es el
    # mensaje de Discord, que se vuelve a leer cada vuelta.
    if not correr:
        print('      correría sheet/procesar_entrada.py --aplicar --limpiar')
    else:
        corre(['sheet/procesar_entrada.py', '--aplicar', '--limpiar'],
              callado=False)
        # ⚠️ LA LLAVE QUE CAMBIÓ DESPUÉS DE PAGARLA, a Logs (01/12/2026, la revisión de salud de las llaves, mejora 8):
        # lo pagado antes del lector contra lo de ahora. Sólo avisa: el recálculo es de Dlx. Nunca frena el ciclo
        if llaves_antes:
            corre(['bot/llaves_cambiadas.py', '--antes', llaves_antes, '--aplicar'], callado=True, mostrar=('⚠️',))

    # ── 1c · la vitrina del Ranking, recalculada ────────────────────
    #
    # 🔴 EL EVENTO ENTRABA Y LA HOJA QUE LA GENTE MIRA QUEDABA IGUAL.
    # `CLAUDE.md` lo tiene medido celda por celda: el Sheet **no calcula
    # nada**, las cuatro hojas de ranking son una vitrina de algo
    # computado afuera. Asi que el paso 1 escribia `Resultados` y `1v1`
    # —correctamente— y `Ranking Temporada` seguia en blanco.
    #
    # Dlx lo encontro mirando: *«ha habido un evento y lo usualmente el
    # github… lo debio de agarrar y actualizar el sheet no? Pues yo lo veo
    # blanco»* (22/09/2026). Lo habia agarrado: #349, EL RAP FECHA 5, FFA.
    # Lo que no existia era este paso.
    #
    # ⚠️ VA DESPUES DE PROCESAR Y ANTES DE LOS POOLS, por el mismo motivo
    # que el paso 1 va antes que el 2: los pools se rebajan del Ranking,
    # asi que un evento procesado sin recalcular la vitrina no llega a
    # las cartas hasta el dia siguiente. Al reves seria peor: recalcular
    # antes de procesar recalcula lo de ayer.
    #
    # ⚠️ ES UNA HOJA PUBLICA y `rankings.py` no escribe si alguna columna
    # quedaria en blanco teniendo datos hoy —`sin_dueno()`—, asi que el
    # riesgo de que un recalculo automatico borre algo esta cerrado del
    # lado del escritor y no con un `if` aca.
    #
    # ⚠️ NO FRENA EL CICLO. Si la vitrina no se puede recalcular, las
    # cartas se dibujan igual con los pools que haya. Lo que no sirve es
    # no dibujar.
    # ⚠️ SON **CINCO** VITRINAS Y ESTO ESCRIBIA UNA. Dlx, 22/09/2026:
    # *«no actualizaste los demas rankings»*. Temporada se recalculaba y
    # Podios, Duelos y Mundial seguian con los numeros pegados a mano de
    # la pre-temporada — el banner de Podios todavia decia «Zignos, 99
    # pts» con la T1 ya arrancada.
    #
    # ⚠️ `Ranking de Ligas` NO ENTRA: sus columnas son `Pts FMS` y `PTB`,
    # de ligas externas. Calcularla seria inventarla.
    #
    # ⚠️ Y VAN EN DOS LLAMADAS PORQUE SON DOS CAMINOS. Temporada pasa por
    # `tabla_nueva()`, que **arrastra** las columnas que no se calculan
    # —Rango, Most Wanted—; las otras tres se calculan enteras. Meterlas
    # en el mismo flujo obligaria a que una sepa del arrastre de la otra.
    # 🔢 QUIÉN PASA EL PORTÓN AL NUMERAR LA VITRINA (12/11/2026): se vuelve a mirar en el paso 2, con el padrón nuevo.
    # Ver `verificados.miembros()` y el paso 2
    try:
        import verificados as _VER1c
        porton_1c = _VER1c.miembros()
    except Exception:                                    # noqa: BLE001
        porton_1c = None
    paso('1c', 'las vitrinas del Oficial')
    if not correr:
        print('      correría sheet/rankings.py --escribir --aplicar')
        print('      y sheet/rankings.py --otras --aplicar')
    else:
        ok_vit = corre(['sheet/rankings.py', '--escribir', '--aplicar'], eco=True)
        # 📣 EL PORQUÉ, EN EL AVISO (Dlx, 12/10/2026, «1. Dale»): los renglones 🔴 de lo que dijo `rankings.py`
        motivo = [l.strip() for l in (_ULTIMA_SALIDA[0] or '').splitlines() if '🔴' in l][-3:]
        # 🔴 Y SI NO SE ESCRIBE, SE AVISA. Esa hoja alimenta el pool de
        # Temporada: congelada, las cartas y la web se quedan con el número
        # de la última corrida buena, y el ciclo sigue en verde. Un DM cada
        # 6 h como mucho (`alertar`), y uno de «volvió» cuando vuelva.
        try:
            import alertar as _AL
            if ok_vit:
                _AL.resuelto('vitrina', 'Ranking Temporada vuelve a escribirse sola.')
            else:
                _AL.alertar('vitrina', '**Ranking Temporada no se está escribiendo**: '
                            'las cartas de Temporada y la web se quedan con los números de '
                            'la última corrida buena.\n' + ('\n'.join('> ' + l[:300] for l in motivo)
                                                            if motivo else 'El motivo está en el log '
                                                            'del ciclo, paso 1c.'))
        except Exception:                                # noqa: BLE001
            pass
        corre(['sheet/rankings.py', '--otras', '--aplicar'], callado=False)
        # 🏆 los tiers de las crews (19/10/2026, `bot/crews_tiers.py`): con la foto de la semana que acaba de dejar
        # `divisiones.json`; si la semana terminó, la cierra —suben, bajan o se mantienen—
        corre(['bot/crews_tiers.py', '--aplicar'], callado=False)
        # ⚠️ LOS ANUNCIOS DE DISCORD, para el hub: `subir_web.py` (paso 2c)
        # arma «lo que viene» con ellos. Antes también los leía el afiche
        # del Lobby; el índice ya no los muestra —están en el hub—.
        corre(['bot/anuncios.py', '--aplicar'], callado=False)
        # 🔴 EL LOBBY YA NO ES UN AFICHE: ES EL ÍNDICE DE LOS DATOS EN
        # CRUDO. Dlx, 24/09/2026: *«el hub será esta página y principalmente
        # nuestro servidor… el sheet es más que todo información raw»*. Ver
        # `sheet/indice.py`.
        # 🗄️ Y DESDE EL 12/11/2026 TAMPOCO EL ÍNDICE: las vitrinas ya no se escriben en el Oficial (etapa 5b de sacar
        # el Sheet), así que el índice contaría filas de tablas congeladas. Queda como estaba, como el resto del Sheet.
        # 🗑️ Y ese mismo día se borraron `sheet/indice.py`, `sheet/lobby.py` y `sheet/entrada_instrucciones.py` (Dlx:
        # «dale, borra lobby.py, indice.py y entrada_instrucciones.py»): sólo escribían el Sheet. Están en el historial.

    # ── 1b · la identidad, desde Discord ────────────────────────────
    #
    # 🔴 DOS ARCHIVOS QUE DECIDEN QUIEN RECIBE CARTA Y CUAL, Y NADIE LOS
    # REFRESCABA. Los dos se escriben corriendo un script a mano:
    #
    #   `datos/verificados.json`    quien tiene el rol Miembro de DRA, o
    #                               sea el porton de identidad entero
    #   `datos/servidores_de.json`  en que servidores esta cada uno, de
    #                               donde sale que carta de Servidor le toca
    #
    # Medido el 22/09/2026: el segundo era del **19/09**, tres dias antes.
    # O sea que quien entro a FFA esa semana no tenia su carta de FFA y
    # **nada avisaba** — el ciclo corria, dibujaba y sellaba, informando
    # exito. Y el primero es peor todavia durante una prueba: alguien se
    # verifica, el archivo no se refresca, y no recibe carta hasta que
    # alguien se acuerde de correr el script.
    #
    # ⚠️ VA EN EL PIPELINE Y NO EN EL `.yml`, por la misma razon que el
    # espejo de las caras: la precondicion es **dibujar**, no «correr en
    # Actions». Puesto en el workflow queda bien para ese llamador y mal
    # para el otro.
    #
    # ⚠️ Y VA ACA Y NO EN EL REPO DE SYNC, aunque aquel hable con Discord
    # todos los dias y parezca el dueño natural de «quien es quien». Dos
    # razones medidas:
    #   · **cadencia.** Aquel corre 1 vez por dia a las 08:00 UTC y esto
    #     corre cada hora. Con el porton alla, quien se verifica a las
    #     09:00 espera 23 h por su carta; aca espera una.
    #   · **el transporte es un agujero nuevo.** Escrito alla, el archivo
    #     tendria que viajar hasta aca por algun lado, y ese salto puede
    #     quedarse viejo en silencio — que es exactamente el problema que
    #     esto viene a cerrar.
    # Lo que SI gana el otro repo es medir el mismo porton en su
    # auditoria diaria: dos cuentas independientes que tienen que dar
    # igual. Si un dia difieren, una de las dos esta mal.
    #
    # ⚠️ NO FRENA EL CICLO. Igual que el padron: la identidad de ayer
    # sirve para dibujar, y lo que no sirve es no dibujar.
    # ── 1a · la cola del bot, al Sheet ──────────────────────────────
    #
    # 🔴 «YA TE ANOTÉ — UN ADMIN TE VA A CARGAR» ERA UNA PROMESA QUE NADIE
    # CUMPLÍA. Cuando alguien corre `/card` y el bot no lo tiene, el Worker
    # le deja el ID en la cola `reg:<id>` de KV y le dice eso. El que vacía
    # esa cola es `sheet/registrar_ids.py`, **local y a mano**, y no estaba
    # en ningún ciclo.
    #
    # Medido el 22/09/2026: **21 en la cola**. Nueve ya tenían su ID —basura
    # acumulada— y **doce eran gente de verdad esperando**, ocho de ellos de
    # FFA, que es justo el servidor de la prueba. Probaron el bot, se les
    # prometió que alguien los cargaría, y nadie iba a hacerlo.
    #
    # ⚠️ SE PUEDE CORRER SOLO PORQUE EL SCRIPT YA ESTÁ HECHO PARA ESO: sólo
    # escribe el caso **inequívoco** —calza exacto y único con alguien sin
    # ID— y todo lo demás va a la hoja `Pendientes`, donde una persona lo
    # ve. Nunca pisa un ID ni adivina un match ambiguo; su propio docstring
    # cuenta por qué (9 sospechas, 6 falsas).
    #
    # ⚠️ Y VA ANTES DEL PADRÓN, que es el paso 2: al revés, el ID que se
    # acaba de cargar recién se usaría en la corrida siguiente.
    #
    # ⚠️ NO FRENA EL CICLO. Que la cola no se vacíe no impide dibujar.
    # 🔑 LAS BAJAS PRIMERO: `/borrar-mis-datos` las deja en KV y todo lo de
    # abajo —la cola del bot, el portón, KV, las cartas— las tiene que ver en
    # esta misma corrida. Ver `bot/olvidar.py traer()`.
    if correr:
        try:
            import olvidar as _OLV
            _n_olv = _OLV.traer()
            if _n_olv:
                print('      %d baja(s) de la Liga (`/borrar-mis-datos`)' % _n_olv)
                # 🗑️ y lo suyo que quedó guardado: inscripciones, frases, votos de jurado (bot/bajas.py)
                import bajas as _BJ
                _BJ.correr()
        except Exception as e:                           # noqa: BLE001
            print('      ⚠️ no pude traer las bajas: %s' % str(e)[:60])

    paso('1a', 'la cola del bot (`/card` de quien no está), al Sheet')
    if not correr:
        print('      correría sheet/registrar_ids.py --aplicar')
    else:
        ok = corre(['sheet/registrar_ids.py', '--aplicar'], callado=False)
        if not ok:
            print('      ⚠️ falló: la cola queda para la próxima')

    # 🔎 QUIÉN ES QUIÉN, SOLO (Dlx, 12/11/2026: «autoidentificación de usuarios… busca tú también usuarios así de
    # frente»). Guarda cada inscripción para siempre —los organizadores vacían el canal— y, cada 3 horas, busca en los
    # 22 servidores la cuenta de quien jugó sin ID y escribe sólo lo que pasa `identificar.automatico()`.
    #
    # ⚠️ ANTES DE 1a2 Y DEL PADRÓN (paso 2), y no después: el ID entra en esta misma corrida. Y `autoverificar` NO
    # verifica un ID puesto acá (`autoidentificar.sin_miembro()`): eso lo decide Dlx al final.
    #
    # ⚠️ NO FRENA EL CICLO: si falla, la búsqueda queda para la vuelta siguiente.
    paso('1a1', 'quién es quién, solo: el Discord de quien juega sin ID')
    if not correr:
        print('      correría bot/autoidentificar.py --aplicar')
    else:
        if not corre(['bot/autoidentificar.py', '--aplicar'], callado=False):
            print('      ⚠️ falló: la búsqueda queda para la próxima')

    # 🔑 ENTRE 1a Y 1b A PROPÓSITO: 1b vuelve a leer quién tiene el Miembro
    # y el paso 2 el padrón, así que quien se verifica acá pasa el portón
    # en esta misma corrida. Ver `bot/autoverificar.py` (#8 y #9 de Dlx).
    #
    # ⚠️ NO FRENA EL CICLO: lo que no se pudo hacer espera a la vuelta
    # siguiente.
    paso('1a2', 'el país y el Miembro de DRA, solos')
    if not correr:
        print('      correría bot/autoverificar.py --aplicar')
    else:
        corre(['bot/autoverificar.py', '--aplicar'], callado=False)

    paso('1b', 'quién está verificado y en qué servidores, desde Discord')
    if not correr:
        print('      preguntaría a Discord por el rol Miembro y por los '
              'dos servidores')
    else:
        # 🔴 SE COMPARA ANTES Y DESPUES, Y UNA CAIDA GRANDE SE DESCARTA.
        # Si Discord devuelve una pagina incompleta, el porton se cierra
        # sobre gente que si esta verificada: no falla, deja de emitir
        # cartas. El mismo 20 % que usan el padron y los pools, por el
        # mismo motivo.
        import verificados as _VER
        antes_v, _ = _VER.cargar()
        try:
            import requests as _rq
            _sd = _rq.Session()
            _sd.headers['Authorization'] = 'Bot ' + _VER._env('DISCORD_TOKEN')
            nuevos, cuantos_ms = _VER.refrescar(_sd)
            if antes_v and len(nuevos) < len(antes_v) * 0.8:
                print('      🔴 los verificados pasaron de %d a %d: lo '
                      'descarto y sigo con los de ayer.'
                      % (len(antes_v), len(nuevos)))
                _VER.guardar(antes_v)
            else:
                print('      %-42s %s -> %d'
                      % ('verificados (rol Miembro en DRA)',
                         len(antes_v) if antes_v else '—', len(nuevos)))
        except Exception as e:                           # noqa: BLE001
            print('      ⚠️ verificados: %s — sigo con los de ayer'
                  % str(e)[:60])

        antes_s = 0
        p_sv = os.path.join(BASE, 'datos', 'servidores_de.json')
        if os.path.exists(p_sv):
            with io.open(p_sv, encoding='utf-8') as f:
                antes_s = len(json.load(f))
        ok = corre(['herramientas/servidores_de.py', '--json'])
        hay_s = 0
        if os.path.exists(p_sv):
            with io.open(p_sv, encoding='utf-8') as f:
                hay_s = len(json.load(f))
        if not ok:
            print('      %-42s ⚠️ falló: sigo con el de ayer'
                  % 'servidores_de.py')
        else:
            print('      %-42s %d -> %d'
                  % ('en qué servidores está cada uno', antes_s, hay_s))
            # 📇 y los de la Lista, a KV (privado; hasta el 12/11/2026 el Operativo), para el paso 0b de la próxima corrida (`bot/apodos_sheet.py`)
            if not corre(['bot/apodos_sheet.py', '--guardar'], callado=False):
                print('      ⚠️ no pude guardar los nombres de Discord en KV: quedan los de antes')

    # 🎙️ QUIÉN ESTÁ EN LA LLAMADA, sólo con un evento en vivo. Dlx,
    # 29/09/2026: «fíjate muy bien para no gastar recursos y solo cuando en
    # vivo seria rentable». Sin nada en vivo no se conecta; con algo, una
    # foto de unos segundos por el Gateway, a KV (son IDs: nunca al repo ni
    # al log). Va DESPUÉS de 1c, que refresca los anuncios, y ANTES de 2d,
    # donde ✅ Decidir la usa como pista. Ver `bot/en_llamada.py`.
    paso('1b2', 'quién está en la llamada (sólo con un evento en vivo)')
    if not correr:
        print('      miraría si hay un evento en vivo y, si hay, quién está '
              'en la llamada')
    else:
        corre(['bot/en_llamada.py', '--aplicar'], callado=False)

    # ── 2 · los pools, desde el Sheet ───────────────────────────────
    paso(2, 'el padrón y los pools, desde el Sheet')
    if '--sin-pools' in sys.argv:
        print('      (--sin-pools: me quedo con los que hay)')
    elif not correr:
        print('      correría construir_padron, construir_pool_temporada y '
              'construir_pool_competitivo')
    else:
        # 🔴 EL PADRON VA PRIMERO, Y HASTA HOY NO ESTABA EN EL CICLO.
        # `datos/padron.json` es **la fuente de identidad** —país, crew,
        # Discord ID, verificado— y lo leen los dos builders de pool,
        # `bot/fotos.py`, `bot/paises_nuevos.py` y el resolvedor de
        # campeones por mención. Sólo se reescribía cuando alguien se
        # acordaba de correr el script.
        #
        # Medido el 22/09/2026: el archivo era del **19/09** y contra el
        # Sheet en vivo le faltaban **5 personas** —cuatro con país,
        # Discord ID y ✅— y **330 marcas de verificado**. O sea que el
        # ciclo corría solo todos los días sobre una identidad de tres
        # días antes, sin fallar.
        #
        # ⚠️ Y VA ANTES DE LOS POOLS porque los pools lo leen: al revés,
        # el padrón fresco recién se usaría al día siguiente.
        #
        # ⚠️ NO FRENA SI FALLA. La identidad de ayer sirve para dibujar;
        # lo que no sirve es no dibujar. Se avisa y se sigue — que es la
        # regla opuesta a la de los pools, y a propósito: sin pools se
        # dibujarían cartas viejas y se sellarían como nuevas.
        #
        # 🏆 Y ANTES, LAS VITRINAS A datos/ (etapa 4a de sacar el Sheet, 11/11/2026): los pools las leen de ahí
        # (`espejo_t1.fuente_vitrina()`, comparando con el Sheet mientras dura la prueba). Las acaban de escribir el
        # paso 1c y el de Podios, Duelos y Mundial. Nunca frena el ciclo: sin archivo, el pool lee el Sheet
        # 🪪 y la Lista y AKAs (etapa 4b): el padrón las lee de ahí
        corre(['sheet/espejo_t1.py', '--vitrinas', '--grillas', '--aplicar'], callado=False)
        import construir_padron as _PAD
        # 🔴 SE GUARDA UNA COPIA ANTES, Y ESA ES LA DIFERENCIA CON LOS
        # POOLS. Ahí el guardián **frena el ciclo**, y con eso alcanza:
        # nada se dibuja ni se sella. Acá el ciclo sigue, así que un
        # padrón roto se usaría para dibujar. Detectarlo sin poder
        # deshacerlo sería avisar de un daño ya hecho.
        viejo_p = None
        if os.path.exists(_PAD.SALIDA):
            with io.open(_PAD.SALIDA, encoding='utf-8') as f:
                viejo_p = f.read()
        antes_p = len(_PAD.cargar())
        ok = corre(['sheet/construir_padron.py'])
        hay_p = len(_PAD.cargar())
        if not ok:
            print('      %-42s ⚠️ falló: sigo con el de ayer'
                  % 'sheet/construir_padron.py')
        elif antes_p and hay_p < antes_p * 0.8:
            # el mismo umbral que los pools, por el mismo motivo: un
            # padrón de tres personas no se lee como un error, se lee
            # como que se fue la Liga entera.
            print('      🔴 el padrón pasó de %d a %d: lo descarto y '
                  'sigo con el de ayer.' % (antes_p, hay_p))
            if viejo_p is not None:
                with io.open(_PAD.SALIDA, 'w', encoding='utf-8') as f:
                    f.write(viejo_p)
        else:
            print('      %-42s %d -> %d'
                  % ('sheet/construir_padron.py', antes_p, hay_p))

        # 🔢 SI ALGUIEN ENTRÓ O SALIÓ DEL PORTÓN DESPUÉS DE LAS VITRINAS, SE VUELVEN A ESCRIBIR, Y ANTES DE LOS POOLS
        # (12/11/2026; Dlx: «Que el puesto de la carta no se corra al verificarse»). El paso 1c numera a los miembros
        # con el padrón de la vuelta anterior, y el 1a2 y el 1b —que van después a propósito, ver arriba— pueden
        # verificar a alguien o ponerle país. El pool, con el padrón nuevo, lo numeraba y la vitrina no: «🔴 la carta y
        # el ranking no dan el mismo puesto en 70» el 12/11 a las 11:22 AM, todos los de abajo corridos uno, hasta la
        # vuelta siguiente. Mover los pasos no servía: el número también depende del padrón, que se rehace recién acá,
        # y el 1a1 lee lo que deja el 1c. Las vitrinas viven en datos/ y reescribirlas cuesta segundos; sólo pasa cuando
        # cambió el portón. ⚠️ Nunca frena el ciclo: si falla, queda como antes y lo arregla la vuelta siguiente
        try:
            import verificados as _VER2
            porton_2 = _VER2.miembros()
        except Exception:                                # noqa: BLE001
            porton_2 = None
        if porton_1c is not None and porton_2 is not None and porton_1c != porton_2:
            entran, salen = len(porton_2 - porton_1c), len(porton_1c - porton_2)
            print('      🔢 %d entraron y %d salieron del portón después de las vitrinas: las vuelvo a numerar'
                  % (entran, salen))
            corre(['sheet/rankings.py', '--escribir', '--aplicar'], mostrar=('🔴', 'en datos/'))
            corre(['sheet/rankings.py', '--otras', '--aplicar'], mostrar=('🔴',))

        # 🔴 SE MIDE EL POOL ANTES Y DESPUES, Y UNA CAIDA GRANDE FRENA.
        #
        # Los builders **pisan** `datos/*.json`. Si el Sheet esta a medio
        # editar, o una hoja se renombro, o la API devuelve una pagina
        # incompleta, el builder puede terminar con codigo 0 y dejar un
        # pool de tres personas. Y eso no se ve como un error: el ciclo
        # lo lee como «135 personas se fueron del pool», no redibuja nada
        # de ellas, y **sella** el estado nuevo. La proxima corrida ya no
        # ve la diferencia.
        #
        # ⚠️ Es la forma que este repo documenta tres veces —lo viejo
        # dado por bueno— pero al reves y peor: acá lo NUEVO es lo roto,
        # y queda sellado como bueno.
        #
        # Un pool puede encoger de verdad (alguien deja de cumplir el
        # requisito), asi que el corte no es «cualquier caida» sino una
        # grande: **20 %**. Por debajo pasa y se avisa.
        antes = {n: len(_pool(n)) for n in ('temporada', 'competitivo')}
        for s in ('sheet/construir_pool_temporada.py',
                  'sheet/construir_pool_competitivo.py'):
            # ⚠️ EL CHEQUEO «¿EL # DE LA CARTA ES EL DEL RANKING?» SE MUESTRA.
            # No frena —un puesto distinto no justifica dejar sin cartas a
            # nadie— pero callado no lo veía nadie.
            ok = corre([s], mostrar=('el puesto de cada carta',
                                     'la carta y el ranking no dan'))
            print('      %-42s %s' % (s, 'ok' if ok else '🔴 falló'))
            if not ok:
                # ⚠️ SIN POOLS NO SE SIGUE. Dibujar con los de ayer sube
                # cartas viejas y las sella como nuevas, que es peor que
                # no correr: el proximo ciclo ya no ve la diferencia.
                print('\n   🔴 sin pools frescos no sigo.\n')
                return 1
        for n, hubo in antes.items():
            hay = len(_pool(n))
            # ⚠️ EN LA CORRIDA DEL ARRANQUE LA CAÍDA ES LA ESPERADA: el pool
            # queda en cero porque la fase de prueba se acaba de vaciar
            if hubo and hay < hubo * 0.8 and not reseteo:
                print('\n   🔴 el pool de %s pasó de %d a %d (-%.0f %%).'
                      % (n, hubo, hay, 100.0 * (hubo - hay) / hubo))
                print('      Eso no parece un cambio real: no sigo. Mirá el')
                print('      Sheet, y si la caída es de verdad corré con')
                print('      `--sin-pools` una vez para aceptarla.\n')
                return 1
            if hay != hubo:
                print('      %-42s %d -> %d' % (n, hubo, hay))
        # 📦 la copia de los dos pools al cerrar la temporada (`sheet/cerrar_pools.py`): sólo el último día y esa noche.
        # Nunca frena el ciclo
        if not corre(['sheet/cerrar_pools.py', '--aplicar'], callado=True, mostrar=('📦 t', '⚠️')):
            print('      ⚠️ la copia de los pools falló')

    # ── 2b · Most Wanted: los buscados del período y quién los cazó ─
    #
    # 🔑 Dlx, 27/09/2026: *«podríamos empezar ahora para ver, pero sería a
    # diario»*. Elige a los buscados una vez por período y recorre las llaves
    # procesadas en cada corrida (ver `bot/most_wanted.py`). Va DESPUÉS de los
    # pools —necesita el puesto de cada uno— y ANTES de la web, que lo muestra.
    #
    # ⚠️ NUNCA FRENA EL CICLO: si falla, la web sigue con el `mw.json` de la
    # corrida anterior y el aviso queda en el log.
    if correr:
        # ── 2b0 · ✍️ el Writing Challenge de FFA (`bot/writing.py`, Dlx 14/10/2026: «cuenta para la Liga») ─────────
        # Lee el canal (una página), guarda cada fecha en `datos/writing.json` —una vez por número— y resuelve quién es
        # quién. Va DESPUÉS del padrón (paso 2), que es con lo que resuelve, y ANTES de las insignias (2b2) y de la
        # Tienda (2b4), que lo leen en esta misma corrida; la Temporada y las misiones (1c) lo suman en la siguiente.
        # Nunca frena el ciclo
        paso('2b0', 'el Writing Challenge de FFA')
        if not corre(['bot/writing.py', '--aplicar'], callado=True, mostrar=('✍️', '⚠️')):
            print('      ⚠️ el Writing Challenge falló: queda lo de la corrida anterior')
        paso('2b', 'Most Wanted')
        if not corre(['bot/most_wanted.py', '--aplicar'], callado=False):
            print('      ⚠️ Most Wanted falló: queda el de la corrida anterior')
        # ── 2b2 · las insignias: después de los pools y del MW, que las dan ─
        # 🔑 Dlx, 27/09/2026: «me gustan todas». Se anotan para siempre en
        # `datos/insignias.json`; ver `bot/insignias.py`. Nunca frena el ciclo.
        paso('2b2', 'las insignias')
        if not corre(['bot/insignias.py', '--aplicar'], callado=False):
            print('      ⚠️ las insignias fallaron: quedan las de la corrida anterior')
        # ── 2b3 · el Lunes de la Liga: el mensaje de la semana en DRA ─────
        # 🔑 Dlx, 27/09/2026: «en el canal ranking global en DRA». Uno por
        # semana, y se edita sólo si cambió. Ver `bot/lunes.py`.
        paso('2b3', 'el Lunes de la Liga')
        if not corre(['bot/lunes.py', '--publicar'], callado=False):
            print('      ⚠️ el Lunes de la Liga no salió: se reintenta en la próxima')
        # ── 2b3d · los paneles de DRA: el ranking, Most Wanted y la semana ─
        # 🔑 Dlx, 13/10/2026: «que DRA sea el centro de la Liga Global», «imagen con botones». Un mensaje por panel que
        # se edita sólo si la imagen cambió (ver `bot/paneles_dra.py`). Sin los canales armados (`herramientas/dra_hub.py`)
        # no hace nada. Nunca frena el ciclo
        paso('2b3d', 'los paneles de DRA')
        if not corre(['bot/paneles_dra.py', '--aplicar'], callado=False):
            print('      ⚠️ los paneles de DRA no se actualizaron: se reintenta en la próxima')
        # ── 2b3b · cómo leyó el bot las llaves de la semana, a Logs ──────
        # 🔑 Dlx, 12/10/2026: «Si me gusta». Uno por semana; ver `bot/salud_lector.py`.
        paso('2b3b', 'cómo leyó el bot las llaves')
        if not corre(['bot/salud_lector.py', '--publicar'], callado=False):
            print('      ⚠️ el informe del lector no salió: se reintenta en la próxima')
        # 📈 y el número completo, por semana, para el Dashboard (`datos/salud_llaves.json`, sólo si cambió; 01/12/2026)
        if not corre(['bot/salud_lector.py', '--tablero'], callado=False):
            print('      ⚠️ el número de las llaves del Dashboard no se actualizó: queda el de antes')
        # ── 2b4 · el precio por cabeza: quién cazó qué, y lo que vence ────
        # 🔑 Dlx, 28/09/2026: «1. Ambos. 2. B». Resuelve los precios que la
        # gente puso en la página (el Durable Object) contra las llaves
        # procesadas; ver `bot/precios.py`. Nunca frena el ciclo.
        # ── 2b3c · el reto del debut (`bot/debutantes.py`, Dlx 12/10/2026): ANTES del 2b4, que se lleva lo que paga
        # en Tienda en el mismo viaje. Nunca frena el ciclo
        paso('2b3c', 'el reto del debut')
        if not corre(['bot/debutantes.py', '--aplicar'], callado=False):
            print('      ⚠️ el reto del debut falló: queda lo de la corrida anterior')
        paso('2b4', 'el precio por cabeza')
        if not corre(['bot/precios.py', '--aplicar'], callado=False):
            print('      ⚠️ el precio por cabeza falló: queda lo de la corrida anterior')
        # ── 2b4b · el Pase de rapero: lo que sabe el ciclo, al objeto ─────
        # 🔑 Dlx, 05/10/2026: «si sigue con todo eso» (el Pase: sólo DRA, con
        # Tareas). Quiénes son miembros y quién jugó en DRA o completó sus
        # misiones cada semana, directo al objeto (no por KV: ver `bot/pase.py`).
        # Nunca frena el ciclo.
        paso('2b4b', 'el Pase de rapero')
        if not corre(['bot/pase.py', '--aplicar'], callado=False):
            print('      ⚠️ el Pase no llegó al objeto: queda lo de la corrida anterior')
        # ── 2b4b2 · los roles de DRA por nivel del Pase y por crew (28/11/2026, paso 9) ──
        # Después del 2b4b, que trae los niveles a datos/pase_niveles.json. Apagados mientras sus tablas estén vacías
        # (bot/roles_pase.py, bot/roles_crew.py): así no le piden nada a Discord. Nunca frenan el ciclo
        paso('2b4b2', 'los roles del Pase y de las crews')
        for _rl in ('bot/roles_pase.py', 'bot/roles_crew.py'):
            if not corre([_rl, '--ciclo'], callado=False):
                print('      ⚠️ %s falló: los roles quedan como estaban' % _rl)
        # ── 2b4b3 · 📬 el buzón en hilos privados de DRA (28/11/2026, paso 9). Ver bot/buzon.js ──
        # Lo de la campana de cada uno, también en Discord, sin DM. Apagado mientras `ENCENDIDO = false` en
        # bot/buzon.js; una ronda por hora aunque esto corra cada media. Nunca frena el ciclo
        paso('2b4b3', 'el buzón en hilos privados de DRA')
        if not corre(['bot/buzon.py', '--aplicar'], callado=False):
            print('      ⚠️ el buzón no corrió: lo que esperaba sale en la ronda siguiente')
        # ── 2b4c · el aviso de los ganadores: se mudó DESPUÉS del 2b8h2 (ver ahí) ──
        # ── 2b5 · cuántos entraron a cada servidor por la Liga ────────────
        # 🔑 Dlx, 29/09/2026: «crea una invitación permanente para cada
        # servidor, y de esta manera podemos reconocer cuántas personas se
        # unieron por ti la Liga Global». Sólo lee los `uses` de Discord; si
        # alguien borró la invitación, lo avisa y no la vuelve a crear. Ver
        # `bot/invitaciones.py`. Nunca frena el ciclo.
        paso('2b5', 'las invitaciones de la Liga')
        if not corre(['bot/invitaciones.py', '--contar', '--aplicar'], callado=False):
            print('      ⚠️ no pude contar las invitaciones: queda la cuenta de antes')
        # ── 2b5b · 🙋 los pedidos de la gente que se aprobaron (17/10/2026) ──
        # Dlx: «¿qué pasa si alguien pierde acceso a su cuenta de Discord y tiene una nueva?». Lo aprobado en el Dashboard
        # de «perdí mi cuenta» y «mi país está mal»: la Lista y, para la cuenta, todo lo de la vieja a la nueva. Casi
        # siempre no hay nada; nunca frena el ciclo. Ver `bot/pedidos.py`
        paso('2b5b', 'los pedidos de la gente')
        if not corre(['bot/pedidos.py', '--aplicar'], callado=True, mostrar=('🙋', '⚠️')):
            print('      ⚠️ no pude aplicar los pedidos: se reintenta en la próxima')
        # ── 2b6 · el «#N» del apodo, sólo de quien está en el Competitivo ──
        # 🔑 Dlx, 29/09/2026: «el nombre automáticamente debería cambiar…
        # ÚNICAMENTE a las personas que están en el competitivo… en toda la
        # liga». Después de los pools, que traen el número. Casi siempre no
        # hay nada que cambiar; nunca frena el ciclo.
        # 🏷️ desde el 18/11/2026 es el estilo que cada uno eligió con /apodo (seis), o el #N y la crew por defecto
        paso('2b6', 'los apodos (/apodo)')
        if not corre(['herramientas/sincronizar_puesto.py', '--ciclo'], callado=False):
            print('      ⚠️ no pude sincronizar los apodos: se reintenta en la próxima')
        # ── 2b7 · el rol de rango en DRA, como el #N del apodo ──────────
        # 🔑 Dlx, 07/10/2026: «si no consume nada hazlo… como lo haces con los apodos». La letra del Competitivo (con su
        # puerta de 10 eventos); sólo toca a quien tiene el rol equivocado, y con tope. Nunca frena el ciclo. Ver
        # `herramientas/roles_rango.py`.
        paso('2b7', 'el rol de rango en DRA')
        if not corre(['herramientas/roles_rango.py', '--ciclo'], callado=False):
            print('      ⚠️ no pude revisar los roles de rango: se reintenta en la próxima')

    # ── 2c · la web, que es lo que ve el que no abre Discord ────────
    #
    # 🔴 ESTE PASO FALTABA Y LA WEB SE QUEDABA VIEJA EN SILENCIO. Medido
    # el 23/09/2026, justo después de un ciclo que dio verde: el pool
    # pasó de **45 a 54** personas y `underlegends.pages.dev` siguió
    # diciendo «45 raperos» y mostrando el ranking de antes. Nada falló
    # —la página respondía 200 con un payload perfectamente válido, sólo
    # que de hace una hora—, que es la forma exacta que este repo
    # documenta una y otra vez.
    #
    # ⚠️ VA ANTES DEL PASO 3, NO AL FINAL, porque la web NO depende de
    # que se dibuje ninguna carta: muestra el pool y los eventos
    # anunciados. Ponerlo junto a la subida de PNG lo dejaría afuera de
    # la rama de «nada cambió» —donde igual puede haber un evento nuevo
    # que anunciar— y lo haría depender de una precondición que no es la
    # suya. Es lo mismo que ya se decidió con el espejo de fotos.
    #
    # ⚠️ Y ES UN DIFF-WRITER: si el payload sale igual al que está en KV
    # no escribe. KV da 1.000 escrituras por día.
    # ── 2b8 · 🎬 las batallas en video de los socios (`bot/videos.py`, Dlx 12/10/2026): antes de la web, que las lleva al
    # perfil. Una lectura entera por día y, en las demás corridas, sólo lo nuevo de cada canal. Nunca frena el ciclo
    if correr:
        paso('2b8', 'las batallas en video')
        if not corre(['bot/videos.py', '--aplicar'], callado=True, mostrar=('🎬', '⚠️')):
            print('      ⚠️ los videos fallaron: queda lo de la corrida anterior')
        # 🎬 y los que sumó cada uno, con sus restricciones (`bot/videos_propios.py`, 12/10/2026)
        if not corre(['bot/videos_propios.py', '--aplicar'], callado=True, mostrar=('🎬', '⚠️')):
            print('      ⚠️ los videos de cada uno fallaron: queda lo de la corrida anterior')
        # 📱 y los shorts de los socios, atados a quien nombran, para la página de Reels (`bot/liga_shorts.py`,
        # 24/11/2026). Lee YouTube una vez por día (hora del este: lo decide el script con `visto`) y en las demás
        # corridas rehace `bot/paginas/liga_shorts.json` sin red, desde `datos/liga_shorts_fuente.json`: la salida no
        # se commitea (guardar.sh guarda sólo `datos/`), así que sale de la fuente en cada corrida, ANTES del hash de
        # `bot/paginas/` del paso 2c. Nunca frena el ciclo
        if not corre(['bot/liga_shorts.py', '--aplicar'], callado=True, mostrar=('📱', '⚠️')):
            print('      ⚠️ los shorts de la Liga fallaron: queda lo de la corrida anterior')
        # 🎞️ y los videos de los canales del Ranking global, cortos y largos (`bot/global_fuente_clips.py`, 25/11/2026, Dlx:
        # «videos nuevos cada día»): lee una vez por día y en todas las corridas rearma `bot/paginas/global_clips.json`
        # desde `datos/`, como los shorts de arriba. Lo recién aparecido va al muro para la campana (`muro.py`)
        if not corre(['bot/global_fuente_clips.py', '--ciclo'], callado=True, mostrar=('🎞️', '⚠️')):
            print('      ⚠️ los videos de los canales fallaron: queda lo de la corrida anterior')
        # 🎞️ y todos juntos, para el buscador de la página nueva (`bot/videos_catalogo.py`, 27/12/2026): sin red, desde lo de
        # arriba. Escribe `bot/paginas/videos_liga.json` y `videos_fuera.json`, que tampoco se commitean. Nunca frena el ciclo
        if not corre(['bot/videos_catalogo.py', '--aplicar'], callado=True, mostrar=('🎞️', '⚠️')):
            print('      ⚠️ el catálogo de videos falló: queda lo de la corrida anterior')
    # ── 2b8b · 💬 los chats generales de cada socio (`bot/chats.py`, Dlx 17/11/2026): una vez por día, desde las 12 PM ET.
    # Sólo números al repo; lo que importa, al Dashboard. Cada servidor lo apaga en su panel. Nunca frena el ciclo
    if correr:
        paso('2b8b', 'los chats generales')
        if not corre(['bot/chats.py', '--aplicar'], callado=True, mostrar=('💬', '⚠️')):
            print('      ⚠️ los chats fallaron: se leen en la próxima corrida')
    # ── 2b8c · 📣 las promociones de los canales de promoción de cada socio (`bot/promos.py`, Dlx 16/10/2026): antes de
    # la web, que las lleva al muro. Sólo lo nuevo de cada canal (`after`). Nunca frena el ciclo
    if correr:
        paso('2b8c', 'las promociones')
        if not corre(['bot/promos.py', '--aplicar'], callado=True, mostrar=('📣', '⚠️')):
            print('      ⚠️ las promociones fallaron: quedan las de la corrida anterior')
    # ── 2b8d · 🏆 los MES AWARDS (`bot/mes_awards.py`, Dlx 16/10/2026): cómo va el mes, los nominados el día 1 y el
    # cierre. Antes de la web, que lleva sus encuestas. Nunca frena el ciclo
    if correr:
        paso('2b8d', 'los MES AWARDS')
        if not corre(['bot/mes_awards.py', '--aplicar'], callado=True, mostrar=('🏆', '⚠️', '✅')):
            print('      ⚠️ los MES AWARDS fallaron: queda lo de la corrida anterior')
        # 📸 y sus láminas de Instagram (`bot/ig_premios.py`, 26/12/2026): sólo cuando un mes o una gala acaba de cerrar. Las
        # publica el motor, si `premios_mes` está prendido. Nunca frena el ciclo
        if not corre(['bot/ig_premios.py', '--ciclo', 'premios'], callado=True, mostrar=('📸', '⚠️')):
            print('      ⚠️ las láminas de los MES AWARDS fallaron: se reintentan en la próxima corrida')
    # ── 2b8e · 📊 las semanas, para compararlas en el Dashboard (`bot/semanas.py`, Dlx 18/10/2026: «comparar actividad,
    # gente y mejoras de gente o peores… con otras semanas»): la actividad, la gente y la foto del ranking de cada lunes.
    # Después de los pools. Nunca frena el ciclo
    if correr:
        paso('2b8e', 'las semanas')
        if not corre(['bot/semanas.py', '--aplicar'], callado=True, mostrar=('⚠️',)):
            print('      ⚠️ las semanas fallaron: queda lo de la corrida anterior')
    # ── 2b8f · 🤝 los tiers (`bot/tiers.py`, Dlx 18/10/2026: «3 tier levels of association»): el nivel que eligió Dlx en
    # el Dashboard, a datos/niveles.json (lo leen el lector de llaves y las ligas en la corrida SIGUIENTE), y el puntaje
    # de cada servidor, al Dashboard. Nunca frena el ciclo
    if correr:
        paso('2b8f', 'los tiers')
        if not corre(['bot/tiers.py', '--aplicar'], callado=True, mostrar=('🤝', '⚠️')):
            print('      ⚠️ los tiers fallaron: quedan los niveles de antes')
    # ── 2b8g · 🔁 los primerizos y los enfriados (`bot/primerizos.py`, 25/10/2026, el research del Dashboard): quién jugó
    # una sola vez y quién dejó de venir, CON NOMBRE, al Dashboard y nunca al repo. La lista la dejó el paso 1c en
    # `.cache/` (mismo trabajo). Nunca frena el ciclo
    if correr:
        paso('2b8g', 'los primerizos')
        if not corre(['bot/primerizos.py', '--aplicar'], callado=True, mostrar=('🔁', '⚠️')):
            print('      ⚠️ los primerizos fallaron: el Dashboard muestra la lista de antes')
    # ── 2b8g1 · 🪪 los que se inscriben y no están verificados (`bot/sin_verificar.py`, Dlx 25/12/2026: «para saber quiénes
    # tenemos que presionar para que se verifiquen»): CON NOMBRE, al Dashboard y nunca al repo. Nunca frena el ciclo
    if correr:
        paso('2b8g1', 'los que se inscriben sin verificarse')
        if not corre(['bot/sin_verificar.py', '--aplicar'], callado=True, mostrar=('🪪', '⚠️')):
            print('      ⚠️ los sin verificar fallaron: el Dashboard muestra la lista de antes')
    # ── 2b8g2 · 💤 los inactivos (`bot/inactivos.py`, Dlx 28/11/2026): 45 días o más sin jugar. Anota quién volvió
    # (`datos/inactivos.json`) y, sólo con `ENCENDIDO` (el OK de Dlx), pone y saca el rol Inactivo de DRA, de a `TOPE`.
    # Los Discord ID ya viajaron al objeto en el 2b8g, con los primerizos. Nunca frena el ciclo
    if correr:
        paso('2b8g2', 'los inactivos')
        if not corre(['bot/inactivos.py', '--ciclo'], callado=True, mostrar=('🔁', '⚠️')):
            print('      ⚠️ los inactivos fallaron: el rol queda como estaba')
    # ── 2b8g2b · 🆕 fuera el Invitado a los verificados (`herramientas/invitados_conocidos.py`, Dlx 29/11/2026: «Sí, en
    # el ciclo»): quien ya tiene el Miembro de DRA no es nuevo. Sólo ese rol, de a `TOPE_CICLO`. Nunca frena el ciclo
    if correr:
        paso('2b8g2b', 'fuera el Invitado a los verificados')
        if not corre(['herramientas/invitados_conocidos.py', '--ciclo'], callado=True, mostrar=('🆕', '⚠️')):
            print('      ⚠️ no pude sacar el Invitado: queda para la vuelta siguiente')
    # ── 2b8g2b2 · 🐉 el apodo de quien ya está verificado (`bot/apodo_dragon.py`, 27/12/2026): «👤 | AKA» → «🐉 | AKA» a quien
    # entró hace poco y ya es Miembro (la página, el ciclo, o salir y volver a entrar). Nunca frena el ciclo
    if correr:
        paso('2b8g2b2', 'el apodo de los verificados')
        if not corre(['bot/apodo_dragon.py', '--ciclo'], callado=True, mostrar=('🐉', '⚠️')):
            print('      ⚠️ no pude mirar los apodos: queda para la vuelta siguiente')
    # ── 2b8g2c · 🧬 las generaciones (`bot/generaciones.py`, Dlx 14/12/2026): desde la persona #3000, cada una que entra a
    # DRA recibe su número para siempre y el rol de su generación (G0 de la 3000 a la 3999, G1…). Nunca frena el ciclo
    if correr:
        paso('2b8g2c', 'las generaciones')
        if not corre(['bot/generaciones.py', '--ciclo'], callado=True, mostrar=('🧬', '⚠️')):
            print('      ⚠️ las generaciones fallaron: los nuevos esperan a la vuelta siguiente')
    # ── 2b8g2d · 📈 los roles de ELO (`bot/roles_elo.py`, Dlx 14/12/2026): el escalón de 100 de cada uno en DRA, al lado
    # de la letra del rango. Sólo con `elo.PROVISIONAL` batallas o más, de a `TOPE`. Nunca frena el ciclo
    if correr:
        paso('2b8g2d', 'los roles de ELO')
        if not corre(['bot/roles_elo.py', '--ciclo'], callado=True, mostrar=('📈', '⚠️')):
            print('      ⚠️ los roles de ELO fallaron: quedan como estaban')
    # ── 2b8g2e · ✦ los niveles de oficio (`bot/roles_niveles.py`, Dlx 14/12/2026): Jurado Novato · Intermedio · Pro por
    # las batallas que juzgó en #veredictos. Nunca frena el ciclo
    if correr:
        paso('2b8g2e', 'los niveles de oficio')
        if not corre(['bot/roles_niveles.py', '--ciclo'], callado=True, mostrar=('✦', '⚠️')):
            print('      ⚠️ los niveles de oficio fallaron: quedan como estaban')
    # ── 2b8g2f · 🎙️ ULAYA convoca cyphers en DRA (`bot/cypher_convoca.py`, Dlx 14/12/2026): sólo los días que DRA no tiene
    # evento, desde la apertura: «hoy hay cypher» desde las 6 PM ET y «arrancó» a las 9. Nunca frena el ciclo
    if correr:
        paso('2b8g2f', 'ULAYA convoca cyphers')
        if not corre(['bot/cypher_convoca.py', '--ciclo'], callado=True, mostrar=('🎙️', '⚠️')):
            print('      ⚠️ la convocatoria de cyphers falló: queda para la vuelta siguiente')
    # ── 2b8g2g · 🔔 el @everyone diario de •「🔔」elige-tus-avisos (`bot/avisos_diario.py`, Dlx 15/12/2026): antes, a
    # quien ya usó el panel le saca el rol temporal; y una vez por día desde las 7 PM ET, hasta la apertura. Nunca frena
    if correr:
        paso('2b8g2g', 'el aviso diario de elegir avisos')
        if not corre(['bot/avisos_diario.py', '--ciclo'], callado=True, mostrar=('🔔', '⚠️')):
            print('      ⚠️ el aviso diario falló: queda para la vuelta siguiente')
    # ── 2b8g2j · 🏷️ lo que la Liga ya sabe, con su rol en DRA (`bot/roles_liga_dra.py`, Dlx 16/12/2026):
    # staff de la página → Staff Web, organizador/jurado/host en su servidor → el de DRA, compitió →
    # Competidor. SÓLO AGREGA. Antes de los separadores, que así le dan OFICIOS en la misma vuelta. Nunca frena
    if correr:
        paso('2b8g2j', 'los roles de la Liga en DRA')
        if not corre(['bot/roles_liga_dra.py', '--ciclo'], callado=True, mostrar=('🏷️', '⚠️')):
            print('      ⚠️ los roles de la Liga en DRA fallaron: quedan como estaban')
    # ── 2b8g2h · ➖ los separadores de DRA (`bot/roles_divisores.py`, Dlx 15/12/2026): a quien tiene algún rol de un bloque,
    # su separador; a quien no tiene ninguno, se lo saca. Después del aviso diario (que saca el rol temporal de AVISOS)
    # y de los de ELO, niveles y generaciones (que cambian RANGO y OFICIOS). De a `TOPE`. Nunca frena el ciclo
    if correr:
        paso('2b8g2h', 'los separadores de DRA')
        if not corre(['bot/roles_divisores.py', '--ciclo'], callado=True, mostrar=('➖', '⚠️')):
            print('      ⚠️ los separadores fallaron: quedan como estaban')
    # ── 2b8g2i · 🌟 el top 5 del ranking (`bot/roles_top.py`, Dlx 15/12/2026): «Top 5 Temporada» y «Top 5 Competitivo»
    # a los cinco primeros de cada vitrina; quien sale, lo pierde. Antes de los separadores no hace falta: van en RANGO
    if correr:
        paso('2b8g2i', 'el top 5 del ranking')
        if not corre(['bot/roles_top.py', '--ciclo'], callado=True, mostrar=('🌟', '⚠️')):
            print('      ⚠️ el top 5 falló: queda como estaba')
    # ── 2b8g3 · 🔁 los que vuelven (`bot/regreso.py`, Dlx 28/11/2026): revancha y crew al objeto, la nostalgia del día en
    # #conversacion, el anuncio de la T2 y el push de «a tu hora». SÓLO lo prendido en `ENCENDIDO` (todo apagado: no lee
    # ni escribe nada). El log no lleva nombres ni IDs. Nunca frena el ciclo
    if correr:
        paso('2b8g3', 'los que vuelven')
        if not corre(['bot/regreso.py', '--ciclo'], callado=True, mostrar=('🔁', '📼', '🗓️', '🔔', '⚠️', '✅')):
            print('      ⚠️ los que vuelven fallaron: no salió nada')
    # ── 2b8g4 · 🎮 el banco de los juegos que hostea ULAYA (`bot/juegos_ulaya.py`, Dlx 29/11/2026): las preguntas y las
    # personas, de los datos que este mismo ciclo acaba de poner al día. Un pedido al objeto; el log, sólo números. Nunca frena
    if correr:
        paso('2b8g4', 'el banco de los juegos de ULAYA')
        if not corre(['bot/juegos_ulaya.py', '--ciclo'], callado=True, mostrar=('🎮', '⚠️')):
            print('      ⚠️ el banco de los juegos no se subió: queda el de antes')
    # ── 2b8g4b · 🎯 el 21/12/2026 abre todo lo de DRA (`bot/abrir_dinamicas.py`, Dlx 14/12/2026: «todo se abre el día 21 de
    # diciembre»; hasta ese día era a los 3.100 miembros): llegada la fecha, prende
    # las impoescritas y busco batalla (las dinámicas esperan el OK de Dlx, 20/12) y lo anuncia con el rol 🎯 Dinámicas. Una sola vez. Nunca frena
    if correr:
        paso('2b8g4b', 'lo de DRA abre el 21/12')
        if not corre(['bot/abrir_dinamicas.py', '--ciclo'], callado=True, mostrar=('🎯', '⚠️', '🔴')):
            print('      ⚠️ el paso de las dinámicas falló: se prueba en la vuelta siguiente')
    # ── 2b8g5 · 💼 a qué servidores llega una postulación «a todos» (`bot/postulaciones.py`, Dlx 29/11/2026): su canal de
    # postulaciones si está activo, el que eligieron en su panel, o ninguno. Una vez por día; el log, sólo números. Nunca frena
    if correr:
        paso('2b8g5', 'las postulaciones de la Liga')
        if not corre(['bot/postulaciones.py', '--ciclo'], callado=True, mostrar=('💼', '⚠️', '🔴')):
            print('      ⚠️ la lista de postulaciones no se puso al día: queda la de antes')
    # ── 2b8g6 · 🌐 el Staff de la página (`bot/staff_web.py`, Dlx 29/11/2026): quiénes tienen el rol y las preguntas de las
    # pruebas de ULAYA, al objeto. Una vez por día; el log, sólo números. Nunca frena
    if correr:
        paso('2b8g6', 'el Staff de la página')
        if not corre(['bot/staff_web.py', '--ciclo'], callado=True, mostrar=('🌐', '⚠️', '🔴')):
            print('      ⚠️ el Staff de la página no se puso al día: queda lo de antes')
    # ── 2b8g7 · 👑 el muro de campeones de DRA (`bot/muro_campeones.py`, Dlx 29/11/2026: «sin roles: el bot, con texto»):
    # cada campeón nuevo de las llaves que este ciclo acaba de procesar, y la tabla de títulos al día. Nunca frena
    if correr:
        paso('2b8g7', 'el muro de campeones')
        if not corre(['bot/muro_campeones.py', '--ciclo'], callado=True, mostrar=('👑', '⚠️', '🔴')):
            print('      ⚠️ el muro de campeones no se puso al día: la próxima vuelta')
    # ── 2b8h · ⭐ la nota de cada rapero en cada evento y el MVP (`bot/notas.py`, Dlx 26/10/2026: «un puntaje de cada
    # rapero así como lo hace al final el partido de fútbol»). Sale de `datos/llaves_t1.json`. Nunca frena el ciclo
    if correr:
        paso('2b8h', 'las notas y el MVP')
        if not corre(['bot/notas.py'], callado=True, mostrar=('⭐', '⚠️')):
            print('      ⚠️ las notas fallaron: quedan las de antes')
    # ── 2b8h2 · 👥 la gente de cada evento: host, staff, jurado e inscritos, guardados (`bot/gente_evento.py`, Dlx
    # 17/11/2026). ANTES de la web, que los cuelga de cada llave. Suma a lo guardado y nunca saca: el canal de inscripciones
    # lo vacían. Nunca frena el ciclo
    if correr:
        paso('2b8h2', 'la gente de cada evento')
        if not corre(['bot/gente_evento.py', '--aplicar'], callado=True, mostrar=('👥', '⚠️')):
            print('      ⚠️ la gente de los eventos falló: queda la de antes')
        # 📌 2b8h3 · quién publicó cada llave, antes de que borren el mensaje (`bot/publicadores.py`, 25/12/2026): lo usa el
        # sueldo del staff para saber quién organizó cuando no hay anuncio. Pocas por vuelta, sólo lee
        if not corre(['bot/publicadores.py', '--aplicar'], callado=True, mostrar=('📌', '⚠️')):
            print('      ⚠️ no se leyó quién publicó las llaves: la próxima vuelta')
        # 🧊 2b8h4 · los que se frenaron (`bot/frenado.py`, Dlx 26/12/2026): quien publicaba llaves seguido, o un servidor, con un
        # silencio que no es lo suyo, a Pendientes. Después de los publicadores. El bot no le escribe a nadie; al log, sólo números
        if not corre(['bot/frenado.py', '--aplicar'], callado=True, mostrar=('🧊', '⚠️')):
            print('      ⚠️ los frenados no se midieron: queda la lista de antes')
    # ── 2b4c · 🏆 los ganadores de cada evento, en el chat general de su servidor (Discord, tanda 2, 17/11/2026) ──
    # DESPUÉS del 2b4b, que reparte los drops que el aviso nombra, y —desde el 18/11/2026— también del 2b8h2: al pie va
    # la imagen «La noche de…» (`bot/noche.py`), con quién organizó y juzgó, que ese paso guarda. Antes iba entre el
    # 2b4b y el 2b5. Una vez por evento; nunca frena el ciclo
    if correr:
        paso('2b4c', 'el aviso de los ganadores')
        if not corre(['bot/aviso_ganadores.py', '--aplicar'], callado=False):
            print('      ⚠️ el aviso de los ganadores falló: queda para la próxima corrida')
    # ── 2b4c0 · 🔁 la última vez que compitió cada cuenta (`bot/ultima_vez.py`, Dlx 26/12/2026): para la marca de quien regresa
    # en el check de las inscripciones. Sólo lee las hojas ya bajadas. Nunca frena el ciclo
    if correr:
        paso('2b4c0', 'la última vez de cada uno')
        if not corre(['bot/ultima_vez.py', '--aplicar'], callado=True, mostrar=('🔁', '⚠️')):
            print('      ⚠️ la última vez de cada uno falló: queda la de antes')
    # ── 2b4c1 · 🎧 la invitación a quien escuchó y no compitió (`bot/invitar_oyentes.py`, Dlx 26/12/2026: «si dale»). JUSTO
    # DESPUÉS del campeón, que es cuando el evento terminó y todavía hay gente en la llamada. Apagada salvo en los servidores
    # prendidos en el Dashboard; en los demás sólo cuenta. Nunca frena el ciclo
    if correr:
        paso('2b4c1', 'la invitación a quien escuchó')
        if not corre(['bot/invitar_oyentes.py', '--aplicar'], callado=True, mostrar=('🎧', '⚠️')):
            print('      ⚠️ la invitación a quien escuchó falló: la próxima vuelta')
    # ── 2b4c2 · 👀 «¿Lo leí bien?» (`bot/lo_lei_bien.py`, Dlx 01/12/2026: «haz todos»): a cada llave terminada de FFA y DDF,
    # su organizador ve la imagen de cómo la leyó el bot con «Está bien» y «Algo está mal»; si la llave cambia después, se
    # edita el mismo mensaje. Lee lo que contestaron y lo deja en `datos/llaves_confirmadas.json`. No frena los puntos
    # ni el ciclo
    if correr:
        paso('2b4c2', '¿lo leí bien?')
        if not corre(['bot/lo_lei_bien.py', '--aplicar'], callado=True, mostrar=('👀', '🔁', '⚠️', '⏸️')):
            print('      ⚠️ «¿lo leí bien?» falló: queda para la próxima corrida')
    # ── 2b4d · 🗞️ las imágenes de la semana para las redes de cada socio (`bot/redes.py`, el plan de los tiers; Dlx,
    # 20/11/2026: «Sí, ármalo»): desde el lunes a las 12 PM ET, una vez por servidor y semana, dos al Tier 2 y cinco al
    # Tier 1, a R2 y a «Tu servidor»; y al canal que eligió su dueño. Después de las notas (2b8h) y de la gente (2b8h2),
    # que dibuja. Nunca frena el ciclo
    if correr:
        paso('2b4d', 'las imágenes de la semana para redes')
        if not corre(['bot/redes.py', '--aplicar'], callado=True, mostrar=('🗞️', '⚠️', '📨')):
            print('      ⚠️ las imágenes de la semana fallaron: se reintentan en la próxima corrida')
    # ── 2b8i · 🏆 las competencias de la semana (`bot/competencias.py`, Dlx 26/10/2026): la Copa por grupos, la Liga de
    # 10 y la Rapid del día, después de las notas (la simulación usa la forma). Nunca frena el ciclo
    if correr:
        paso('2b8i', 'las competencias de la semana')
        if not corre(['bot/competencias.py'], callado=True, mostrar=('🏆', '⚠️')):
            print('      ⚠️ las competencias fallaron: quedan las de antes')
    # ── 2b8j · 🎬 los shorts de los eventos grabados: YA NO ESTÁN EN EL CICLO (Dlx, 26/11/2026: «que lo de la madrugada no
    # lo interrumpa»). Los lanza `.github/workflows/shorts.yml` (bot/shorts_eventos.py) cada media hora, a toda hora:
    # el ciclo duerme de 3 a 11 AM ET. Y `datos/shorts_eventos.json` salió de guardar.sh: lo escribe ese trabajo solo
    # ── 2b8k · 🎙️ ¿ULAYA grabó cada evento? (`bot/auditar_grabaciones.py`, Dlx 25/11/2026, el #1 de la tanda): una vez por
    # día, desde las 12 PM ET, cruza las llaves del día anterior con las entregas de Logs y, si faltó alguna, UN resumen al
    # canal de Logs con la causa si se sabe; el mismo servidor 2 veces en 3 días, DM a Dlx. Del 22 al 24/11 se perdió casi
    # la mitad afuera de FFA y se vio a mano dos eventos después. Su recuerdo va en guardar.sh. Nunca frena el ciclo.
    # Desde el 26/12/2026, además, la lista a Pendientes del Dashboard, sin mensajes: a las 2 AM ET y al mediodía (bot/sin_grabar.js)
    if correr:
        paso('2b8k', 'la auditoría de las grabaciones')
        if not corre(['bot/auditar_grabaciones.py', '--aplicar'], callado=True, mostrar=('🎙️', '⚠️', '📨')):
            print('      ⚠️ la auditoría de las grabaciones falló: se intenta en la próxima corrida')
    # ── 2b9 · 🏟️ las ligas de los servidores (`bot/ligas.py`, Dlx 12/10/2026: «1. A», «2. Me gusta»): cada batalla con
    # su resultado, para la pestaña «Ligas» de la web y como duelos (Ranking Duelos y Win%: los toma el paso 1c de la
    # corrida siguiente, como las misiones). Nunca frena el ciclo
    # ── 2b8b · 📅 lo agendado con /agendar (`bot/agenda.py`, Dlx 12/10/2026: «5. D»): antes de la web, que lo pone en
    # el calendario como un anuncio más. Nunca frena el ciclo
    if correr:
        paso('2b8b', 'la agenda')
        if not corre(['bot/agenda.py', '--aplicar'], callado=True, mostrar=('📅', '⚠️')):
            print('      ⚠️ la agenda falló: queda lo de la corrida anterior')
    if correr:
        paso('2b9', 'las ligas')
        if not corre(['bot/ligas.py', '--aplicar'], callado=False):
            print('      ⚠️ las ligas fallaron: queda lo de la corrida anterior')
        # 🎙️ a cuáles les graba ULAYA sus batallas (`bot/ligas_grabar.py`, Dlx 19/12/2026): la regla sobre las ligas de esta
        # corrida, a datos/ligas_grabar.json, que lee el grabador. Todo apagado hasta que se prenda una
        if not corre(['bot/ligas_grabar.py', '--aplicar'], callado=True, mostrar=('✅', '⚠️')):
            print('      ⚠️ qué ligas se graban: queda lo de la corrida anterior')
    # ── 2b9b · 📈 el ascenso de cada servidor, al día (`bot/ascenso.py`, Dlx 17/10/2026: «crear un ascenso actualizado
    # para cada servidor para sus ligas… que sea opción y se ponga en /settings», «y también que esté en la página»): su
    # tabla oficial más lo que vino después, con sus reglas. Después de las ligas (quién juega cada una no suma) y antes
    # de la web. Publica sólo donde lo prendieron en /settings. Nunca frena el ciclo
    if correr:
        paso('2b9b', 'el ascenso de cada servidor')
        if not corre(['bot/ascenso.py', '--aplicar'], callado=True, mostrar=('📈', '⏳', '⚠️')):
            print('      ⚠️ el ascenso falló: queda lo de la corrida anterior')
    # ── 2b9c · 🏟️ las cartas de liga (`05_Liga/ciclo.py`, Dlx 26/10/2026: «que todas las personas de las ligas tengan
    # su tarjeta de ligas»): una por persona y por liga, dibujada sólo si cambió (el sello es el hash de la carta, como el
    # de la Bloqueada) y subida a R2. Después de las ligas (2b9) y ANTES de la web (2c): el índice que deja,
    # `datos/cartas_liga.json`, es lo que la página y `/card` leen para saber quién tiene cuál. Con tope por vuelta —una
    # carta tarda ~3 s y esto corre en `escuchar`—: lo que no entra sale en la próxima. Nunca frena el ciclo
    if correr:
        paso('2b9c', 'las cartas de liga')
        if not corre(['05_Liga/ciclo.py', '--aplicar', '--tope', '60'], callado=False):
            print('      ⚠️ las cartas de liga fallaron: quedan las de la corrida anterior')
    # ── 2b10 · los roles de la página ─────────────────────────────────
    # 🔑 Dlx, 13/10/2026: «en cada perfil aparezca el rol de cada uno». Los que salen solos —Competidor, del pool;
    # Socio, Staff, Organizador, Jurado y Host, de Discord (`datos/roles_discord.json`, paso 1b)— al objeto, que les
    # suma los que pone Dlx. Ver `bot/roles.py`. ⚠️ NO FRENA: sin esto quedan los de la corrida anterior
    if correr:
        paso('2b10', 'los roles de la página')
        if not corre(['bot/roles.py', '--aplicar'], callado=False):
            print('      ⚠️ los roles fallaron: quedan los de la corrida anterior')
    # ── 2b11 · 🧰 el kit privado de cada servidor (`bot/kits.py`, Dlx 17/11/2026): su tier, sus beneficios, cómo está el
    # bot ahí y el link para darle Administrador. A R2 sólo lo que cambió. Nunca frena el ciclo
    if correr:
        paso('2b11', 'el kit de cada servidor')
        if not corre(['bot/kits.py', '--aplicar'], callado=True, mostrar=('🧰', '⚠️', '🟡', '✅')):
            print('      ⚠️ los kits fallaron: quedan los de antes')
    if correr:
        paso('2c', 'la web')
        corre(['bot/subir_web.py', '--aplicar'], callado=False)
        # 📸 la portada de «Las noches de ayer» para Instagram (`bot/ig_premios.py`, 26/12/2026), después de `datos/muro.json`: una
        # vez por noche, y otra sólo si cambió algo de lo que se ve. Nunca frena el ciclo
        if not corre(['bot/ig_premios.py', '--ciclo', 'noche'], callado=True, mostrar=('📸', '⚠️')):
            print('      ⚠️ la portada de la noche falló: se reintenta en la próxima corrida')
        # 🛟 y la copia de lo público en R2, por si Cloudflare se queda sin cupo (`bot/copia.py`, 30/12/2026): cada 2 h y media
        if not corre(['bot/copia.py', '--aplicar'], callado=True, mostrar=('🛟', '⚠️')):
            print('      ⚠️ la copia de emergencia falló: queda la de antes')
        # ── 2c2 · el aviso de cada evento, al día ─────────────────────────
        # 🔑 Dlx, 07/10/2026 («dale, me gusta», «añade nivel de intensidad»): el aviso sale al cargar el evento, cuando
        # el ranking todavía no se rehízo; acá, después del ranking, las insignias y Publicaciones (2c), se le suma lo
        # que cambió, y la tarjeta nueva del campeón cuando el ciclo la redibuja. Se EDITA: no vuelve a sonar. Nunca
        # frena el ciclo. Ver `bot/aviso_evento.py`.
        paso('2c2', 'el aviso de cada evento, al día')
        if not corre(['bot/aviso_evento.py', '--al-dia', '--aplicar'], callado=False):
            print('      ⚠️ no pude poner al día los avisos: se reintenta en la próxima')
        # ── 2c2f · 🗂️ los foros de DRA: servidores-rap, crews y ligas ─────
        # 🔑 Dlx, 28/11/2026: «vamos a actualizar eso con la información actual, socios actuales… lo mismo con CREWS y
        # ligas». Una publicación por socio, crew y liga, que se EDITA sólo si cambió (`bot/foros_dra.py`). Después de 2c:
        # usa las ligas y los socios de esta vuelta. Apagado hasta el sí de Dlx (`ENCENDIDO`); la hora y la madrugada las
        # mira el script. Nunca frena el ciclo
        paso('2c2f', 'los foros de DRA')
        if not corre(['bot/foros_dra.py', '--aplicar'], callado=False):
            print('      ⚠️ los foros de DRA no se actualizaron: se reintenta en la próxima')
        # ── 2c3 · el anuncio que sale solo a su hora ──────────────────────
        # 🔑 Dlx, 19/10/2026: «publícalo tú automáticamente en la corrida de las 1pm». Lo que está en
        # `datos/anuncio_programado.json`, en su ventana y una sola vez (anotado y mirando el canal antes). Después de 2c:
        # la página ya tiene lo que el anuncio cuenta. Nunca frena el ciclo. Ver `bot/anuncio_programado.py`.
        paso('2c3', 'el anuncio que sale solo a su hora')
        if not corre(['bot/anuncio_programado.py', '--aplicar'], callado=False):
            print('      ⚠️ el anuncio programado no salió: se reintenta en la próxima, dentro de su ventana')

        # 🔴 Y EL SITIO EN SI, QUE HASTA HOY NO SE DESPLEGABA SOLO.
        # Cloudflare Pages está conectado al repo **privado**, así que
        # desde que el trabajo se mudó al público ningún cambio del hub
        # llegaba — y no fallaba: la página seguía viva con su HTML del
        # día que alguien pusheó allá mientras este paso le refrescaba el
        # payload cada media hora. **Las dos mitades de la misma página
        # con dos edades distintas.**
        #
        # ⚠️ SOLO CUANDO EL SITIO CAMBIO. Un despliegue por corrida serían
        # ~48 por día para publicar los mismos cinco archivos. El sello es
        # el hash de `bot/paginas/`, que es la misma idea que
        # `comun/huella_codigo.py` con otra carpeta.
        try:
            hs = hashlib.sha256()
            d = os.path.join(SCR, 'paginas')
            for raiz, _ds, _fs in os.walk(d):
                for f in sorted(_fs):
                    hs.update(f.encode())
                    hs.update(io.open(os.path.join(raiz, f), 'rb').read())
            h = hs.hexdigest()[:16]
            p = os.path.join(BASE, 'datos', 'web_sello.json')
            viejo = ''
            if os.path.exists(p):
                viejo = (json.load(io.open(p, encoding='utf-8'))
                         or {}).get('hash', '')
            if h != viejo:
                print('      el sitio cambió: desplegando')
                if corre(['bot/paginas_subir.py', '--aplicar'], callado=False):
                    json.dump({'hash': h, 'cuando': time.strftime(
                        '%Y-%m-%dT%H:%M:%S')},
                        io.open(p, 'w', encoding='utf-8', newline='\n'))
            else:
                print('      el sitio no cambió: no lo despliego')
        except Exception as e:                               # noqa: BLE001
            # ⚠️ NO PUEDE TUMBAR EL CICLO. Lo que de verdad tiene que pasar
            # todas las noches es dibujar; que el hub quede una corrida
            # atrás es molesto y no es una caída.
            print('      ⚠️ no pude desplegar el sitio: %s' % str(e)[:90])

    # ── 2d · lo que una persona contestó en ✅ Decidir ──────────────
    #
    # 🔴 CONTESTAR TIENE QUE HACER ALGO, O NADIE CONTESTA. `Pendientes`
    # juntaba dudas y ningún proceso leía las respuestas: Dlx, 24/09/2026,
    # *«es muy confusa… por eso no la he usado»*. `sheet/decidir.py` aplica
    # lo contestado —alias a la hoja AKAs, decisiones de eventos, Discord
    # IDs— y rehace la hoja con lo que sigue abierto.
    #
    # ⚠️ Y LA HOJA AKAs SE LEE ACÁ, Y ANTES NO SE LEÍA NUNCA. `datos/akas.json`
    # sólo se rehacía corriendo `construir_akas.py` a mano: un alias que
    # alguien escribía en la hoja no llegaba al ranking. Va después de
    # Decidir, que puede agregar alias; las vitrinas, que son las que
    # fusionan por alias, lo toman en la corrida siguiente.
    #
    # ⚠️ VA AL FINAL, lejos de las vitrinas. Iba pegado a ellas y sus
    # lecturas sumaban a la ráfaga: el 24/09 a las 12:23 PM ET el paso de
    # Podios/Duelos/Mundial murió con un 429 que duró 93 s. Lo que cuesta
    # es media hora: un alias contestado llega a las vitrinas en la
    # corrida siguiente.
    #
    # ⚠️ NO FRENA EL CICLO. Si la hoja no contesta, las dudas esperan.
    paso('2d', 'lo contestado en ✅ Decidir, y los alias de la hoja AKAs')
    if not correr:
        print('      correría sheet/pendientes.py --barrer --aplicar, bot/reportes.py --aplicar, '
              'bot/decidir_ia.py --aplicar, sheet/decidir.py --aplicar, bot/a_mano.py --aplicar, sheet/construir_akas.py --a-la-grilla --aplicar y '
              'sheet/construir_akas.py')
    else:
        # 🔴 PRIMERO SE CIERRA LO QUE SE ARREGLÓ SOLO, y ACÁ, antes de pintar
        # ✅ Decidir. El barrido vivía sólo al final del trabajo `dibujar`,
        # que se saltea cuando no hay cartas: una batalla que la llave ya
        # resuelve o un nombre que ya tiene alias seguían preguntándose
        # hasta que algo cambiara en las cartas. Lo vio el 28/09/2026 el
        # arreglo de las menciones: MARRUECOS resolvía 7 batallas y ✅
        # Decidir las seguía mostrando. Va después del paso 1, que deja la
        # lista fresca de las batallas sin ganador.
        corre(['sheet/pendientes.py', '--barrer', '--aplicar'], callado=False)
        # 📣 y lo que la gente avisó desde la página que está mal en una llave
        # (Dlx, 28/09/2026: «ok»), antes de pintar: sale en ✅ Decidir en esta
        # misma corrida. Ver `bot/reportes.py`.
        corre(['bot/reportes.py', '--aplicar'], callado=False)
        # 🤖 y las pruebas de lo que sigue abierto (19/12/2026): la llave como está hoy en Discord, lo que se grabó, y la IA para
        # lo que las reglas no contestan. Deja sus propuestas en `datos/decidir_ia.json` y las aplica `decidir.py`, acá abajo.
        # ⚠️ NO FRENA: si falla, `decidir.py` corre con las propuestas de antes, y vuelve a mirar cada una con la cola de hoy
        corre(['bot/decidir_ia.py', '--aplicar'], callado=False)
        # 🗄️ las pruebas que Discord no guarda —cambios de apodo, ediciones de las llaves, quién estuvo en la llamada y quién abrió
        # el micrófono—, en privado y un archivo por día (19/12/2026, Dlx: «sí»). No frena: ver `bot/pruebas_privadas.py`
        corre(['bot/pruebas_privadas.py', '--aplicar'], callado=False)
        # 🗺️ con `eco`: la salida se ve igual y el mapa en vivo lee cuántas
        # preguntas quedaron (ver `_estado_final`)
        if corre(['sheet/decidir.py', '--aplicar'], callado=False, eco=True):
            import re as _re
            m = _re.search(r'(\d+) pregunta\(s\)', _ULTIMA_SALIDA[0])
            if m:
                _ESTADO['decidir'] = int(m.group(1))
        # ✋ «A MANO» (01/12/2026, Dlx: «algo que añadamos manualmente cosas nuevas sin la necesidad de activar todo ese
        # sistema»): lo que Dlx pidió en el Dashboard y vive en datos/ —una insignia, el país o el nombre en la Lista, un
        # ganador más de los MES AWARDS—, una vez cada uno, y le avisa al objeto cómo le fue. Acá y no antes: escribe la
        # Lista (es de `escuchar`) y deja el alias de un renombre antes de `construir_akas.py`. Ver `bot/a_mano.py`
        corre(['bot/a_mano.py', '--aplicar'], callado=False)
        # 🪪 y lo que Dlx dijo por chat que son DOS personas (`datos/akas_a_mano.json`, `no_confundir`), a la tabla
        # «NO CONFUNDIR» de la grilla, que es la que se lee: hasta el 18/11/2026 no llegaba nunca (Ragna y Ragnar,
        # decidido el 15/10, se volvió a preguntar un mes después). Ver `construir_akas.a_la_grilla()`
        corre(['sheet/construir_akas.py', '--a-la-grilla', '--aplicar'], callado=False)
        # 🪪 AKAs recién tocada por ✅ Decidir, a datos/ antes de armar los alias (etapa 4b de sacar el Sheet)
        corre(['sheet/espejo_t1.py', '--grillas', '--aplicar'], callado=False)
        corre(['sheet/construir_akas.py'], callado=False)

    # ── 2e · las tarjetas de quien se fue, a la semana ──────────────
    #
    # 🔑 Dlx, 27/09/2026: «que sus tarjetas se borren después de 1 semana
    # si se va». Quien no pasa el portón ya no las ve —KV y la página lo
    # filtran— pero seguían en R2 para siempre. Ver `bot/fuera.py`: un reloj
    # por persona que vuelve a cero si vuelve a pasar, y que se commitea
    # (`datos/fuera_desde.json`, en `bot/ci/guardar.sh`).
    #
    # ⚠️ VA DESPUÉS DE 1b Y DE 2: pregunta por el portón de ESTA corrida.
    paso('2e', 'las tarjetas de quien se fue hace una semana')
    if not correr:
        print('      correría bot/fuera.py --aplicar')
    else:
        corre(['bot/fuera.py', '--aplicar'], callado=False)

    # ── 2g · el Operativo, en datos/ ─────────────────────────────────
    #
    # 🗄️ LA ETAPA 1 DE SACAR EL SHEET (Dlx, 11/11/2026: «adelante, pero asegúrate de que todo esté bien»):
    # `Resultados`, `1v1` y `Eventos Procesados`, tal cual, en `datos/t1_*.json`. Todavía no los lee nadie: se mira
    # que sigan iguales al Sheet corrida tras corrida. Ver `sheet/espejo_t1.py`.
    # ⚠️ VA AL FINAL: después de todo lo que escribe esas hojas en esta corrida (1, 0c, 2d). Nunca frena el ciclo.
    paso('2g', 'el Operativo, en datos/')
    if not correr:
        print('      correría sheet/espejo_t1.py --aplicar')
    else:
        corre(['sheet/espejo_t1.py', '--aplicar'], callado=False)
    return None


def _datos_de_ahora(devolver=None):
    """🕐 LOS DATOS DE ESTE MOMENTO, NO LOS DE CUANDO EMPEZÓ EL DIBUJO (22/12/2026). `dibujar` puede tardar dos horas y sube KV y
    la web al final: con los `datos/` de su checkout sacaba de KV a quien se verificó mientras tanto. Trae de `main` los que
    cambiaron ahí y esta corrida no tocó, y devuelve sus nombres; con esa lista (`devolver`) los deja como estaban, porque si no
    `guardar.sh` los tomaría por cambios de esta corrida y pisaría lo que `escuchar` commitee después. Sólo en Actions."""
    def git(*a):
        return subprocess.run(['git', '-C', BASE] + list(a), capture_output=True, text=True, encoding='utf-8')
    if devolver is not None:
        if devolver:
            # lo que esta corrida escribió encima (el sello de la web) se queda como cambio suyo; el resto vuelve
            tocados = set(git('diff', '--name-only', '--', *devolver).stdout.split('\n')) - {''}
            if tocados:
                git('reset', '-q', 'HEAD', '--', *sorted(tocados))
            quietos = [x for x in devolver if x not in tocados]
            if quietos:
                git('checkout', 'HEAD', '--', *quietos)
        return []
    if not os.environ.get('GITHUB_ACTIONS') or git('fetch', '-q', '--depth=1', 'origin', 'main').returncode:
        return []
    mios = set(git('diff', '--name-only', 'HEAD').stdout.split('\n'))
    van = [x for x in git('diff', '--name-only', '--diff-filter=M', 'HEAD', 'FETCH_HEAD', '--', 'datos').stdout.split('\n')
           if x and x not in mios]
    if van and git('checkout', 'FETCH_HEAD', '--', *van).returncode:
        git('checkout', 'HEAD', '--', *van)
        return []
    print('      🕐 %d archivo(s) de datos al día con main, para no subir los de hace un rato' % len(van))
    return van


def main():
    correr = '--correr' in sys.argv
    t0 = time.time()
    print('\n══ EL CICLO %s ══' % ('' if correr else '(simulacro)'))
    # 🔒 los textos de las inscripciones no están en el repo: se traen de R2 antes de que nadie los lea, y los vuelve a guardar
    # `guardar.sh` (o este programa al terminar, en una PC). Sin ellos no se sigue: ver bot/insc_privadas.py
    import insc_privadas as _INSC
    _INSC.abrir(estricto=correr)
    # 👥 la lista de miembros de cada servidor, una vez por corrida: ver bot/miembros.py. En el temporal, y se borra al terminar
    if correr and not os.environ.get('UL_MIEMBROS'):
        import atexit
        import tempfile
        os.environ['UL_MIEMBROS'] = tempfile.mkdtemp(prefix='ul-miembros-')
        atexit.register(shutil.rmtree, os.environ['UL_MIEMBROS'], ignore_errors=True)
    # 🔑 EL ID DEL OPERATIVO, UNA VEZ: los scripts que se lanzan abajo lo
    # heredan en `ID_OPERATIVO` en vez de preguntarle cada uno a Apps
    # Script. Ver `explorar_operativo.id_operativo()`. Si falla, cada uno
    # vuelve a su forma de siempre.
    try:
        sys.path.insert(0, os.path.join(BASE, 'sheet'))
        from explorar_operativo import id_operativo as _id_op
        os.environ.setdefault('ID_OPERATIVO', _id_op())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ no confirmé el ID del Operativo (%s): cada paso lo busca solo'
              % str(e)[:60])

    # 🗄️ LAS GRILLAS DEL OPERATIVO, AL DÍA ANTES QUE NADA (12/11/2026, «dale, sigue con apagar la prueba de la Lista»):
    # la Lista, AKAs, Pendientes, ✅ Decidir y Config se copian a datos/ y el resto de la corrida las lee de ahí, sin
    # preguntarle al Sheet (`espejo_t1.al_dia()`, que deja `ESPEJO_GRILLAS` en el entorno que heredan los pasos). Va
    # ACÁ y no en el paso 2 porque el paso 1 ya las lee. Sólo en `escuchar`: `dibujar` no las necesita al día.
    # ⚠️ NUNCA FRENA: la que no se pudo copiar se lee del Sheet, como antes
    if correr and '--solo-dibujar' not in sys.argv:
        try:
            sys.path.insert(0, os.path.join(BASE, 'sheet'))
            import espejo_t1 as _EJ
            _EJ.al_dia()
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ no puse las grillas al día (%s): se leen del Sheet' % str(e)[:60])

    # 🔴 `--solo-dibujar`: EL TRABAJO `dibujar` NO REPITE LO DE `escuchar`.
    # Corría el ciclo entero otra vez —leer Discord, cargar los eventos,
    # recalcular las vitrinas, rebajar los pools y desplegar el hub— un
    # minuto después de que `escuchar` lo hiciera y lo commiteara. Medido
    # la mañana del 24/09/2026: el `dibujar` de las 10:33 AM ET repitió
    # los pasos 1 a 2c, se comió el mismo 429 que `escuchar` y perdió las
    # vitrinas. Todo lo que el dibujo necesita ya viene en este checkout:
    # el workflow lo hace después del commit de `escuchar`.
    #
    # ⚠️ SI EL COMMIT DE `escuchar` NO LLEGÓ, se dibuja con los pools de
    # la corrida anterior y la siguiente se pone al día. Lo que no pasa
    # es que se dibuje algo que no está en el repo.
    if '--solo-dibujar' in sys.argv:
        print('\n   ⏭  --solo-dibujar: de la carga a la web ya lo hizo '
              '`escuchar`; este checkout es su commit')
    else:
        r = _lo_barato(correr)
        if r is not None:
            return r

    # ── 2f · las fotos que faltan ───────────────────────────────────
    # 📸 01/10/2026: EL CICLO NO TRAÍA LA FOTO DE NADIE. Se bajaban a mano
    # (`bot/fotos.py --bajar`), la última vez el 20/09, así que quien se
    # verificó después tenía la tarjeta con la inicial: **24** el 01/10,
    # MILICA entre ellos, y Dlx lo vio en su `/card`. Nada fallaba —sin foto
    # la carta va con la inicial—, por eso nadie se enteró en diez días.
    #
    # ⚠️ VA JUSTO ANTES DE «QUÉ CAMBIÓ»: la foto nueva entra al sello de esta
    # misma corrida (`cara=` en `que_cambio`) y la tarjeta sale con la cara
    # ahora, no en la vuelta siguiente.
    #
    # ⚠️ NO FRENA EL CICLO: sin foto, la carta sale igual, con la inicial.
    # ⚡ Y SÓLO EN `escuchar` (10/11/2026): `dibujar` corre unos minutos después sobre su commit, y repetirlo era listar
    # y releer los ~430 `d:` de KV otra vez por vuelta (KV leía ~57.000 de 100.000 por día, casi todo el ciclo). Quien
    # se verifica en esos minutos tiene su foto en la vuelta siguiente
    paso('2f', 'las fotos que faltan, de Discord a R2')
    if not correr:
        print('      bajaría las fotos que faltan (`fotos.para_el_ciclo()`)')
    elif '--solo-dibujar' in sys.argv:
        print('      ⏭  las trajo `escuchar` en esta misma vuelta')
    else:
        try:
            sys.path.insert(0, SCR)
            import fotos as _FT
            _FT.para_el_ciclo()
        except Exception as e:                           # noqa: BLE001
            print('      ⚠️ las fotos: %s — sigo con las que hay' % str(e)[:70])

    # ── 2f2 · 🏷️ el inventario de TAGs y lo que eligió cada uno (Dlx, 25/10/2026) ──
    # «que los tags de abajo sean personalizables en cada tarjeta… desde el inventario». Suma al inventario lo que hoy
    # muestra cada carta, se lo manda al objeto y trae lo elegido, revisado, para las cartas (`datos/tags_elegidos.json`).
    # ⚠️ VA ANTES DE «QUÉ CAMBIÓ»: el TAG elegido entra al sello y la carta sale con él en esta misma corrida. Nunca frena
    # el ciclo: sin esto, cada carta lleva el TAG de su cascada, como siempre. Ver `bot/tags_inventario.py`
    paso('2f2', 'los TAGs elegidos')
    if not correr:
        print('      sumaría el inventario de TAGs y traería lo elegido (`bot/tags_inventario.py --aplicar`)')
    elif not corre(['bot/tags_inventario.py', '--aplicar'], callado=False):
        print('      ⚠️ los TAGs elegidos fallaron: queda lo de la corrida anterior')

    # ── 2f3 · 🎭 el estilo de juego que eligió cada uno (Dlx, 16/11/2026) ──
    # Lo eligen en el Inventario (una vez por temporada); esto lo trae del objeto y lo deja en `datos/estilos.json`, que
    # lee la columna izquierda de la Competitiva. ⚠️ Antes de «qué cambió», como el TAG: entra al sello y la carta sale
    # con él en esta corrida. Nunca frena el ciclo. Ver `bot/juegos.py`
    paso('2f3', 'los estilos de juego elegidos')
    if not correr:
        print('      traería los estilos de juego elegidos (`bot/juegos.py --aplicar`)')
    elif not corre(['bot/juegos.py', '--aplicar'], callado=False):
        print('      ⚠️ los estilos de juego fallaron: queda lo de la corrida anterior')

    # ── 2 · que cambio ──────────────────────────────────────────────
    paso(3, 'qué cambió')
    import que_cambio as QC
    if not QC.por_campo():
        print('      🔴 falta datos/campos_por_carta.json — corré')
        print('         python herramientas/que_pide_cada_carta.py')
        return 1
    motivos = []
    cam, nuevas, idas, hay_sello = QC.cambios(motivos)
    # ⚠️ DECIR **POR QUE** SON TANTAS. Una corrida que toca 138 personas
    # de golpe puede ser un cambio de codigo —normal y correcto— o el
    # Sheet a medio editar. Sin esta linea las dos se ven igual, y la
    # primera reaccion ante «552 cartas» es cancelar.
    # 🌙 Y CUÁNTAS ESPERAN A LA MADRUGADA: lo que cambió sólo de dibujo no
    # se pide de día. Ver `que_cambio.cambios()` y `madrugada.REDIBUJO`.
    esperan = motivos[1] if len(motivos) > 1 else {}
    for carta, (n_datos, cod) in sorted((motivos[0] if motivos else {}).items()):
        if cod and esperan.get(carta):
            print('      🌙 cambió el CÓDIGO de la %s: %d carta(s) esperan a '
                  'la madrugada' % (carta, esperan[carta]))
            print('         (%d cambiaron además de datos: ésas van ahora)'
                  % n_datos)
        elif cod:
            print('      ⚠️ cambió el CÓDIGO de la %s: le toca a todo el '
                  'pool' % carta)
            print('         (%d de ellas además cambiaron de datos)' % n_datos)
    if not hay_sello:
        print('      no hay sello anterior: la primera corrida sella y no')
        print('      dibuja nada. `python bot/que_cambio.py --sellar`')
        return 1

    trabajo = {}
    # ⚠️ A UNA PERSONA NUEVA TAMPOCO SE LE PIDEN LAS CUATRO A CIEGAS: si
    # no tiene pais, su carta de Pais no se emite —«sin dato no hay
    # pieza»— y pedirla es un fallo permanente que se reintenta todos
    # los dias. Ver `que_cambio.emitibles()`.
    for quien in nuevas:
        # ⚠️ SIN CARTAS QUE EMITIR NO ES TRABAJO: quien no está en la Lista
        # no tiene ninguna (las LIBRES, 29/09/2026), y un `set()` acá
        # arrancaba el job de dibujar para no dibujar nada.
        cs = QC.emitibles(quien)
        if cs:
            trabajo[quien] = cs
    for quien, cs in cam.items():
        trabajo.setdefault(quien, set()).update(cs)

    if idas:
        print('      %d ya no está(n) en el pool (su carta queda en R2): %s'
              % (len(idas), ', '.join(idas[:6])))
    if not trabajo:
        print('      ✅ nada cambió en las cuatro cartas%s'
              % (' · 🌙 %d esperan a la madrugada' % sum(esperan.values())
                 if esperan else ''))
        _avisar_actions(False, 0, 0)
        # ⚠️ PERO LAS BLOQUEADAS SE MIRAN IGUAL. Ver rehacer_bloqueadas():
        # su contador puede moverse sin que se mueva ninguna carta.
        n_bq = rehacer_bloqueadas() if correr else 0
        # 🃏 y las cartas chicas que falten (ver abajo, después de las tandas)
        if correr:
            corre(['bot/subir_cartas.py', '--chicas', '300'], callado=False)
        # 🎁 y las miniaturas de los links cortos (crews y referidos, bot/og_links.py): sólo las que cambiaron
        if correr:
            corre(['bot/og_links.py', '--subir'], callado=False)
            # 👥 y la imagen de la tarjeta de crew de quien la eligió (bot/cartas_crew.py): también acá, porque el Líder la
            # cambia sin que se mueva ninguna carta. Nunca frena el ciclo
            corre(['bot/cartas_crew.py'], callado=False)
        # 🔴 Y KV SE REFRESCA SIEMPRE, no sólo si hubo Bloqueadas. Quien
        # PIERDE el portón —se le saca la verificación, pide salir— no
        # cambia ninguna carta, así que esta rama no redibujaba nada y KV
        # lo seguía teniendo: `/card` le contestaba igual. Pasó el
        # 24/09/2026: el portón volvió a ser sólo DRA (2.686 -> 2.576) y
        # la corrida dijo «no había nada que hacer» con 86 de más en KV.
        # Cuesta ~5 s y es un diff-writer: escribe lo que cambió.
        # 🔑 `--mismas-cartas` SI NO SE SUBIÓ NINGUNA BLOQUEADA: sin cartas
        # nuevas, `meta` sólo cambiaría por su sello, que es la hora. Era una
        # escritura de KV por corrida para nada. Ver `solo_las_que_cambiaron()`.
        if correr:
            corre(['bot/subir_datos.py'] + ([] if n_bq else ['--mismas-cartas']),
                  callado=False)
        print('\n   listo en %.1f s · %s\n'
              % (time.time() - t0,
                 '%d Bloqueada(s) al día' % n_bq if n_bq
                 else 'no había nada que hacer'))
        return 0
    n_cartas = sum(len(v) for v in trabajo.values())

    # 🔑 ACA TERMINA EL TRABAJO BARATO Y EMPIEZA EL CARO, Y POR ESO SE
    # PUEDE CORTAR JUSTO ACA. Todo lo de arriba —leer Discord, escribir
    # el Sheet, rebajar los pools, refrescar KV y la web— son **segundos**
    # y no necesitan navegador. De acá para abajo se dibuja, y una corrida
    # que dibuja puede tardar dos horas.
    #
    # 🔴 Y ESO NO ES SOLO PLATA: ES FRESCURA. El `concurrency` del
    # workflow encola, así que mientras un redibujo de dos horas corre,
    # **nadie escucha Discord**. Con el corte, escuchar sale cada media
    # hora pase lo que pase y dibujar va aparte.
    #
    # ⚠️ SE IMPRIME EN EL FORMATO QUE ACTIONS LEE (`name=value` a
    # `$GITHUB_OUTPUT`) porque el que decide si arranca el job de dibujar
    # es el workflow, no este proceso. Sin esto habría que parsear el log,
    # que es la clase de acople que se rompe el día que alguien cambia una
    # palabra del mensaje.
    if '--sin-dibujar' in sys.argv:
        # ✅ KV ANTES DE DIBUJAR (22/12/2026, RaphoneMC: «complete todos los pasos pero no me verifica»). `d:<id>` es lo que le
        # dice a la página y a `/card` que ya estás verificado, y se escribía sólo al TERMINAR de dibujar: ese día cada dibujo
        # tardaba casi dos horas, así que quien se verificaba veía «Verificarme» todo ese rato, con su rol de Miembro puesto
        if correr:
            corre(['bot/subir_datos.py', '--mismas-cartas'], callado=False)
        print('\n   ✋ --sin-dibujar: %d persona(s) y %d carta(s) quedan '
              'para el próximo paso' % (len(trabajo), n_cartas))
        _avisar_actions(True, len(trabajo), n_cartas)
        print('\n   listo en %.1f s\n' % (time.time() - t0))
        return 0

    # ⚠️ ARRIBA DE ~50 PERSONAS ESTE CAMINO ES EL LENTO, Y CONVIENE
    # DECIRLO. Aca se dibuja **una carta por proceso**, o sea que arrancar
    # Chromium se paga 13 veces por persona: 1,7 min cada una, 235 para
    # las 138. Los scripts en tanda levantan **un solo Chromium** y hacen
    # lo mismo en ~95 (`generar_todas.py` 23 + `tanda_servidores.py` 72).
    #
    # Se cruzan cerca de 56 personas. Por debajo gana este camino —no
    # redibuja a nadie de mas—; por encima gana la tanda.
    #
    # ⚠️ NO SE CAMBIA DE CAMINO SOLO. Seguir igual **siempre avanza**:
    # cada tanda queda sellada, asi que aunque tarde varias corridas
    # nunca se traba. Saltar a otro camino con otra forma de subir y de
    # sellar seria un segundo flujo que casi nunca corre — y un flujo que
    # casi nunca corre es uno que no esta probado el dia que hace falta.
    if len(trabajo) > 50:
        # 🔴 LA CUENTA SALE DE LAS PASADAS, NO DE UN 1,7 POR PERSONA. Ese número
        # era de cuando se dibujaba de a una carta por proceso: el 25/09/2026
        # anunciaba ~648 min para un trabajo que tardó 51 (auditoría).
        _cm = camisetas([q for q, cs in trabajo.items() if 'servidor' in cs])
        _pas = sum(len(_cm.get(q, SERVIDORES)) + 1 if c == 'servidor' else 1
                   for q, cs in trabajo.items() for c in cs)
        print('      ⚠️ son muchas: %d pasada(s), ~%.0f min.'
              % (_pas, _pas * SEG_POR_CARTA / 60.0 / PARALELO))
        # ⚠️ ACÁ SE RECOMENDABA DIBUJAR A MANO «con un solo Chromium (~95
        # min)»: desde que las tandas van en paralelo y la Servidor dibuja
        # sólo sus camisetas, este camino es el rápido (~22 min para 633).
        print('         Cada tanda queda sellada: si se corta, la próxima sigue.')
    print('      %d persona(s) · %d carta(s)' % (len(trabajo), n_cartas))
    for quien in sorted(trabajo)[:10]:
        print('         %-18s %s' % (quien, ', '.join(sorted(trabajo[quien]))))
    if len(trabajo) > 10:
        print('         … y %d más' % (len(trabajo) - 10))

    # ── 3 a 7 · POR TANDAS, SELLANDO CADA UNA ──────────────────────
    #
    # 🔴 EN TANDAS PORQUE SI NO **SE TRABA SOLO**. Medido el 21/09/2026:
    # una persona son **1,7 min** —sus 4 cartas mas las 9 por servidor,
    # un proceso por carta—. El job de Actions corta a los 30, o sea que
    # arriba de **17 personas** muere en el medio. Y como el sello iba al
    # final, no sellaba nada: la corrida siguiente rehacia TODO y volvia
    # a morir en el mismo lugar. Para siempre.
    #
    # ⚠️ Y NO ES UN CASO EXTREMO: el Score sale del ranking del pool
    # entero, asi que el primer evento de la T1 le cambia el Score a
    # **todos**. La corrida mas comun de las grandes era justo la que se
    # trababa.
    #
    # Con tandas, cada una que termina queda **subida y sellada**: una
    # corrida cortada pierde como mucho la tanda en curso y la siguiente
    # arranca donde quedo. Avanza siempre.
    if not correr:
        paso(5, 'dibujar')
        print('      dibujaría %d carta(s) de %d persona(s)'
              % (n_cartas, len(trabajo)))
        # 🔴 LA ESTIMACION SALE DE `SEG_POR_PERSONA`, NO DE UN 1,7
        # ESCRITO ACA. Ese 1,7 quedo de cuando se dibujaba una carta por
        # proceso, y al batear la tanda siguio anunciando **542 minutos**
        # de un trabajo de 70 — o sea que el simulacro, que existe para
        # decidir si conviene correr, mentia por 8x en la direccion mas
        # asustadora. Un numero escrito a mano al lado de uno medido.
        # ⚠️ Y LA SERVIDOR CUENTA POR DIEZ. Es la propia mas una por
        # servidor, asi que contarla como una subestima el trabajo diez
        # veces — que es el mismo error que el 1,7 escrito a mano, dado
        # vuelta. La primera version de esta linea decia «7 min» de un
        # trabajo de 70.
        _cm = camisetas([q for q, cs in trabajo.items() if 'servidor' in cs])
        pasadas = sum(len(_cm.get(q, SERVIDORES)) + 1 if c == 'servidor' else 1
                      for q, cs in trabajo.items() for c in cs)
        print('      en %d tanda(s) de hasta %d · %d pasada(s) · ~%.0f min'
              % ((len(trabajo) + POR_TANDA - 1) // POR_TANDA, POR_TANDA,
                 pasadas, pasadas * SEG_POR_CARTA / 60.0 / PARALELO))
        print('\n   (simulacro: no toqué nada — corré con --correr)\n')
        return 0

    # 🔴 LAS CARAS, ANTES DE DIBUJAR. Sin esto el runner dibuja **15 de
    # 138**. `comun/respaldo.py` busca la foto en dos lugares:
    # `03_Servidor/disenos/_avatares/` —versionado, 116 MB— y
    # `comun/fotos/<temporada>/` —el espejo de R2, **gitignoreado**—. Un
    # clone limpio trae el primero y no el segundo, asi que hoy la nube
    # depende de que 422 fotos de personas reales vivan en el historial
    # de git, que es exactamente lo que `CLAUDE.md` prohibe para la otra
    # carpeta. Con el espejo, R2 pasa a ser la fuente y el repo puede
    # soltarlas. Medido el 21/09/2026: **112 de 138 con `_avatares/` y
    # 112 sin el**.
    #
    # ⚠️ VA ACA Y NO EN EL WORKFLOW, y la diferencia es cual es la
    # precondicion de que. Lo que necesita las caras es **dibujar**, no
    # «correr en Actions»: puesto en el .yml queda bien para ese llamador
    # y mal para el otro —una persona con el repo recien clonado corre
    # `pipeline.py --correr` y saca cartas con la inicial, sin que nada
    # avise—. Ademas cuesta 34 s y el 97 % de las corridas no dibuja
    # nada: aca ya pasamos el `return 0` de «nada cambió», asi que solo
    # se paga el dia que sirve.
    #
    # ⚠️ NO CORTA LA CORRIDA SI R2 NO CONTESTA. Una carta con la inicial
    # es peor que con la cara y muchisimo mejor que no tener carta.
    paso(4, 'las caras, desde R2')
    hace_falta_el_navegador()
    bajar_las_caras()

    os.makedirs(SALIDA, exist_ok=True)
    gente = sorted(trabajo)
    tandas = [gente[i:i + POR_TANDA]
              for i in range(0, len(gente), POR_TANDA)]
    subidas, sellados, fallaron = 0, [], []

    for nt, lote in enumerate(tandas, 1):
        paso(5, 'tanda %d de %d · %d persona(s)'
             % (nt, len(tandas), len(lote)))
        corte = time.time() - 2
        malos = set()

        # 🔴 UNA LLAMADA POR CARTA Y POR TANDA, NO POR PERSONA. Los cuatro
        # generadores aceptan varios nombres desde siempre y este paso los
        # llamaba **de a uno**. Lo caro no es dibujar, es arrancar
        # Chromium. Medido el 22/09/2026 con `03_Servidor/generar.py`:
        #
        #     nombres   s/persona
        #        1        6.50
        #        5        1.91
        #       20        1.41
        #       60        1.34
        #
        # ⚠️ Y LA SERVIDOR SON DIEZ LLAMADAS POR PERSONA —la propia mas
        # nueve servidores—, asi que cada persona pagaba **diez arranques**
        # para ~13 s de dibujo: los 1,7 min por persona que el encabezado
        # de este archivo da por sentados.
        #
        # 🔴 Y ESO NO ERA TEORICO. Hoy el sello marco las **319** para
        # redibujar —cambio la huella de codigo, no los datos— y el
        # simulacro anuncio **542 minutos**, sobre 2.000 al mes. La corrida
        # en la nube habria gastado sus 120 de timeout sin terminar, **cada
        # hora**. Con la tanda entera, esas mismas 319 son ~70 min.
        #
        # ⚠️ EL EXITO SE MIRA EN EL ARCHIVO, NO EN EL CODIGO DE SALIDA. Con
        # una llamada por persona alcanzaba con el `returncode`; con diez
        # nombres adentro, una que no salga no lo cambia. Es la regla de
        # este repo —contar lo que salio— aplicada donde antes no hacia
        # falta.
        por_carta = {}
        for quien in lote:
            for c in trabajo[quien]:
                por_carta.setdefault(c, []).append(quien)
        llamadas = []
        # 🏠 quien vive en un servidor sin carta no va en la llamada de las propias: se la tumba a todos (`casa_sin_carta()`)
        prestadas = casa_sin_carta(por_carta.get('servidor') or [])
        for c, quienes in sorted(por_carta.items()):
            print('      %-12s %d persona(s)' % (c, len(quienes)))
            propias = [q for q in quienes if c != 'servidor' or q not in prestadas]
            if propias:
                llamadas.append(list(COMO[c][0]) + sorted(propias))
            if c == 'servidor':
                # ⚠️ la Servidor son DIEZ: la propia y una por servidor,
                # porque `/card` abre en la del servidor donde escribiste.
                #
                # 🔴 Y SUS FALLOS CUENTAN. Antes se ignoraba el resultado
                # de estas nueve: si fallaban, la persona se sellaba igual
                # —su carta «servidor» habia salido— y sus nueve `sv-*`
                # quedaban viejas **para siempre**, porque el sello no
                # vuelve a marcarlas como pendientes.
                #
                # 🔑 Y SÓLO LAS QUE SE PUEDEN PEDIR: ver `camisetas()`.
                camis = camisetas(quienes)
                por_sv = {}
                for q, svs in camis.items():
                    for sv in svs:
                        por_sv.setdefault(sv, []).append(q)
                llamadas += [list(COMO[c][0]) + sorted(qs) + ['--sv=%s' % sv]
                             for sv, qs in sorted(por_sv.items())]
        # ⚠️ TODAS LAS PASADAS DE LA TANDA A LA VEZ, y RECIÉN DESPUÉS se
        # cuenta lo que salió. Ver `PARALELO`: el éxito se sigue mirando
        # en el archivo y no en el código de salida, igual que antes.
        from concurrent.futures import ThreadPoolExecutor
        t_tanda = time.time()
        with ThreadPoolExecutor(max_workers=PARALELO) as ex:
            list(ex.map(corre, llamadas))
        print('      %d pasada(s) en %.1f min, de a %d'
              % (len(llamadas), (time.time() - t_tanda) / 60, PARALELO))
        camiseta_como_propia(prestadas)
        for c, quienes in sorted(por_carta.items()):
            # quien no tiene ni propia ni camiseta no tiene Servidor que esperar: si se la esperara, no se sellaría nunca
            faltan = no_salieron(c, [q for q in quienes if c != 'servidor' or prestadas.get(q, q)], corte,
                                 camisetas(quienes) if c == 'servidor' else None)
            for quien, que in faltan:
                malos.add(quien)
                fallaron.append('%s/%s' % (quien, que))
            if faltan:
                print('         ⚠️ %s: %d no salió/salieron' % (c, len(faltan)))

        # ⚠️ EL MTIME Y NO EL NOMBRE. Una carta vieja de la misma persona
        # se llama igual que la nueva: es el bug que tenian generar_todas,
        # tanda_servidores y subir_cartas el 20/09.
        frescos = []
        for _c, (_, carpeta, _pref) in COMO.items():
            d = os.path.join(BASE, carpeta)
            if os.path.isdir(d):
                frescos += [f for f in glob.glob(os.path.join(d, '*.png'))
                            if os.path.getmtime(f) >= corte]
        print('      %d PNG' % len(frescos))
        if not frescos:
            print('      🔴 ni un PNG en esta tanda: no subo ni sello')
            continue

        # ⚠️ `--sin-subir` DIBUJA Y NO PUBLICA, y existe para poder probar
        # la cadena entera sin poner una carta en produccion. Sin el, la
        # unica forma de verificar el ciclo es subir algo de verdad — y
        # para provocar un cambio hay que tocar el pool, o sea publicar
        # una carta con un dato inventado. Tampoco sella ni borra: no se
        # puede decir «esto ya se dibujo» de algo que no se subio.
        if '--sin-subir' in sys.argv:
            print('      (--sin-subir: %d PNG quedaron en su carpeta, '
                  'no subí ni sellé)' % len(frescos))
            continue

        # ⚠️ LA SUBIDA TAMBIEN EN LOTES. Windows corta la linea de
        # comandos en 32.768 caracteres y cada ruta absoluta mide ~86:
        # arriba de unas 380 revienta con un error del sistema operativo
        # que no dice nada util. Medido: 552 archivos son 47.472.
        ok = True
        for i in range(0, len(frescos), POR_SUBIDA):
            if not corre(['bot/subir_cartas.py']
                         + frescos[i:i + POR_SUBIDA], callado=False):
                ok = False
                break
        if not ok:
            print('      🔴 la subida falló: NO sello esta tanda. El '
                  'próximo ciclo la reintenta.')
            continue
        subidas += len(frescos)
        # 🖼️ y la foto con su marco de quien tiene uno puesto (bot/con_marco.py): con la carta nueva, la vieja con marco
        # mostraría los números de antes. Sólo afecta a quien tiene marco
        try:
            import con_marco as CM
            CM.avisar(CM.correr([q for q in lote if q not in malos], cambiaron=trabajo))
        except Exception as e:                           # noqa: BLE001
            print('      ⚠️ las fotos con marco no salieron (%s)' % str(e)[:70])

        # 🔴 SELLAR DESPUES DE SUBIR, Y SOLO A LOS QUE SALIERON BIEN. Al
        # reves, una corrida cortada deja el sello diciendo que todo se
        # dibujo y los cambios se pierden para siempre.
        #
        # ⚠️ Se le pasa la lista ACUMULADA y no solo la de esta tanda:
        # `sellar(solo=...)` parte del sello que hay en disco, asi que
        # pasarle unicamente el lote de ahora funciona igual — pero si
        # alguna vez deja de partir del previo, esto sigue siendo
        # correcto. Es la version que no depende de ese detalle.
        bien = [q for q in lote if q not in malos]
        if bien:
            sellados += bien
            # 🔴 SÓLO LAS CARTAS QUE SE PIDIERON: ver `que_cambio.sellar()`
            QC.sellar({q: set(trabajo.get(q) or ()) for q in set(sellados)})
            print('      ✅ sellé %d de %d' % (len(bien), len(lote)))
        if malos:
            print('      %d sin sellar (falló alguna carta): se reintenta'
                  % len(malos))

        # R2 es la copia que importa; el disco es un intermedio. La misma
        # regla que sigue `bot/tanda_servidores.py`, y no es solo espacio:
        # un PNG viejo con el mismo nombre que el nuevo es exactamente la
        # trampa que causo los tres bugs de conteo del 20/09.
        for f in frescos:
            try:
                os.remove(f)
            except OSError:
                pass

    subidas += rehacer_bloqueadas()

    # 🃏 LAS CARTAS CHICAS DE LA PÁGINA (19/10/2026): las nuevas ya suben con su chica; esto completa las que falten
    # —las de antes, o una que no subió— y borra las que se quedaron sin su grande. Nunca frena el ciclo
    corre(['bot/subir_cartas.py', '--chicas', '300'], callado=False)
    # 🎁 LAS MINIATURAS DE LOS LINKS CORTOS (17/11/2026): la de cada crew y la de cada link de referido, sólo las que
    # cambiaron (bot/og_links.py). Nunca frena el ciclo: sin la imagen, la vista previa usa el logo o la tarjeta
    corre(['bot/og_links.py', '--subir'], callado=False)
    # 👥 LA TARJETA DE CREW DE QUIEN LA ELIGIÓ (27/12/2026): su imagen para /card y las listas, sólo las que cambiaron
    # (bot/cartas_crew.py). Nunca frena el ciclo: sin la nueva queda la de antes, y sin ninguna, su Temporada
    corre(['bot/cartas_crew.py'], callado=False)

    # ── KV, UNA SOLA VEZ AL FINAL ──────────────────────────────────
    # ⚠️ Es un diff-writer y KV da 1.000 escrituras por dia: llamarlo por
    # tanda reescribiria `meta` una vez por tanda para nada. Lo que
    # guarda —que cartas tiene cada uno— queda bien con la ultima.
    if subidas:
        paso(6, 'refrescar KV')
        frescos_de_origin = _datos_de_ahora()
        corre(['bot/subir_datos.py'], callado=False)
        # 🔴 Y LA WEB OTRA VEZ, CON LAS CARTAS YA NUEVAS. La web se sube al
        # escuchar —antes de dibujar— y marca como «actualizándose» las
        # cartas cuyo dato cambió; sin esta vuelta la marca quedaba hasta
        # el ciclo siguiente, media hora después de que la carta ya
        # estaba bien. Y lleva la versión nueva de cada carta (`?v=`), que
        # es lo que hace que el navegador pida la imagen nueva.
        corre(['bot/subir_web.py', '--aplicar'], callado=False)
        _datos_de_ahora(frescos_de_origin)

    if fallaron:
        print('\n   🔴 %d carta(s) fallaron: %s'
              % (len(fallaron), ', '.join(fallaron[:8])))
    print('\n   listo en %.1f min · %d carta(s) subida(s) · %d de %d '
          'persona(s) selladas'
          % ((time.time() - t0) / 60, subidas, len(sellados), len(trabajo)))
    faltan = len(trabajo) - len(sellados)
    if faltan:
        print('   el próximo ciclo sigue con las %d que faltan\n' % faltan)
    else:
        print('')
    return 0


if __name__ == '__main__':
    # 🗺️ el estado para el mapa en vivo se escribe también si el ciclo
    # termina con `sys.exit()` o revienta: justo esas son las que hay que ver
    try:
        _codigo = main()
    except SystemExit as _e:
        _estado_final(_e.code)
        raise
    except BaseException:
        _estado_final(1)
        raise
    _estado_final(_codigo)
    sys.exit(_codigo)
