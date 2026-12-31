# -*- coding: utf-8 -*-
"""LA HUELLA DEL CODIGO QUE DIBUJA CADA CARTA.

    python comun/huella_codigo.py          las cuatro huellas y que mira
    python comun/huella_codigo.py --que    la lista de archivos, por carta

🔴 POR QUE EXISTE: EL SELLO MIRABA LOS DATOS Y NO EL CODIGO.

`bot/que_cambio.py` decide que redibujar comparando **los datos** de
cada persona contra el sello. Eso deja afuera la mitad del problema: si
cambia el codigo que dibuja, los datos son identicos y **no se redibuja
nada**. La carta se queda vieja en silencio y el ciclo informa «nada
cambio» todos los dias.

⚠️ NO ES HIPOTETICO, YA PASO Y ESTA DOCUMENTADO. `CLAUDE.md` cuenta que
la Competitiva *«tenia las fotos y dibujaba la inicial en 93 de 112»*:
ese arreglo fue un cambio de codigo puro —`gencomp.py` pasando a
preguntarle al respaldo— con **cero cambios en el pool**. Con el sello
de hoy, esas 112 cartas se hubieran quedado con la inicial para
siempre. Lo mismo el arreglo del emoji y el de los avatares.

⚠️ Y `mapa_viejo()` NO LO CUBRIA, por dos razones. Avisa —imprime— pero
no redibuja; y compara **mtime**, que un `git checkout` reescribe, asi
que en Actions, donde todos los archivos nacen con la hora del
checkout, no detecta nada nunca.

QUE SE MIRA, Y POR QUE TANTO
-----------------------------
Cada carta mira **su carpeta y `comun/` entera**, los `.py` y los
`.css`. Lo primero es obvio; lo segundo es la decision.

⚠️ SE PENSO EN SEGUIR EL GRAFO DE IMPORTS —para que tocar
`comun/emblema.py`, que solo usa la Servidor, no redibuje la Temporada—
y se descarto. Un grafo al que le falta una arista hace que una carta
**no** se redibuje, que es la direccion peligrosa del error; `comun/`
entera falla hacia redibujar de mas. Es la misma regla que ya tiene
escrita `que_cambio.huellas()`: *«se redibuja de mas antes que de
menos»*.

Y el costo esta medido, no estimado. Sobre los ultimos **89 commits**
del repo, esto hubiera disparado en **9** — y los nueve son cambios
reales al dibujo, incluidos los tres casos de arriba.

POR QUE POR AST Y NO POR BYTES
-------------------------------
Este proyecto escribe comentarios y docstrings enormes: un hash crudo
del archivo dispararia un redibujo de 138 cartas cada vez que se
corrige una redaccion. `ast.dump()` de un arbol **sin docstrings** no
ve comentarios ni docstrings ni formato — solo cambia cuando cambia lo
que el programa hace.

Medido sobre los mismos 89 commits: por bytes hubieran sido 10 disparos
y por AST son 9. El que se ahorra es `ac46bef`, un barrido de
comentarios — o sea **138 cartas que no se redibujan al gusto**.

⚠️ `ast.dump` PUEDE CAMBIAR ENTRE VERSIONES DE PYTHON, y entonces las
cuatro huellas cambian de golpe y se redibuja todo una vez. Es caro y
es raro, y sobre todo **falla hacia el lado seguro**: redibuja de mas.
Atarlo a la version de Python para evitarlo abriria el caso contrario
—Python cambia Y el codigo cambia, y el cambio real se pierde— que es
el error que este archivo existe para cerrar.

AGREGAR UN SELF-CHECK A UN MODULO DE `comun/` CUESTA 552 REDIBUJOS
-------------------------------------------------------------------
🔴 **Pasó el 21/09/2026 y se decidió pagarlo.** Se le agregaron
`_self_check()` a `crews`, `escudos`, `requisitos` y `temporada` —cuatro
modulos de `comun/`— y nada mas: ninguna funcion de dibujo cambio.
Verificado con el diff. Aun asi las cuatro huellas se movieron y el
ciclo marco **552 cartas, ~235 min de Actions**, para producir cartas
**identicas pixel a pixel**.

⚠️ **SE PENSO EXCLUIR LOS CHEQUEOS Y SE DESCARTO, por dos razones que
conviene no volver a recorrer:**

1. **Habria que excluir por una lista de nombres a mano**, que es
   justo lo que el comentario de mas abajo dice que NO se hace: la
   auto-exclusion de este archivo funciona porque sale de `__file__`,
   no de una lista que alguien tiene que mantener correcta para
   siempre.
2. 🔴 **Y `verificar()` SI esta en el camino del dibujo.**
   `03_Servidor/disenos/todos_sv.py:61` —el motor de layout vivo de la
   Servidor— hace `RG.verificar()` **al importarse**. O sea que un
   nombre que suena a «solo un chequeo» decide si esa carta se dibuja
   o revienta. Una lista de nombres «que no dibujan» lo habria dejado
   afuera, y ese es exactamente el error que no se puede cometer.

Excluir el bloque `if __name__ == '__main__':` si seria estructural y
seguro —por definicion no corre cuando un generador importa— pero **no
alcanza**: lo que mueve la huella son las `def` de nivel de modulo, no
el bloque.

Asi que el costo se paga. Es raro —endurecer un modulo de `comun/` no
pasa todos los dias—, es **una vez** por tanda de cambios, y falla
hacia el lado seguro. Lo que no hay que hacer es sorprenderse: si
despues de tocar `comun/` el ciclo dice «le toca a todo el pool», esto
es por que.

LA VERSION 2: LO QUE SE SACA POR SU FORMA, NUNCA POR SU NOMBRE (19/10/2026)
--------------------------------------------------------------------------
🔴 **El 19/10/2026 cinco lineas redibujaron el pool entero.** Para que la
consola de Windows imprimiera emojis se le agrego a `comun/sin_foto.py`
un `sys.stdout.reconfigure(...)`: ningun pixel cambia, y el ciclo tardo
44 minutos en vez de ~10, con el de despues 35 minutos en la cola. Dlx:
*«dale»*, a que eso no vuelva a pasar.

Se sacan DOS cosas, y las dos por su FORMA —la regla de arriba sigue: nada
por una lista de nombres—:

1. **el bloque `if __name__ == '__main__':` de nivel de modulo**: por
   definicion no corre cuando un generador importa el modulo;
2. **la sentencia que solo reconfigura la consola** —`sys.stdout` o
   `sys.stderr` `.reconfigure(...)`, sola o adentro de un `try` que no
   hace otra cosa—: cambia como se ESCRIBE en la consola, no lo que se
   dibuja.

⚠️ `verificar()` y los `_self_check()` SIGUEN ADENTRO: son `def`, y una
`def` puede correr al importarse (ver la razon 2 de arriba).

⚠️ CAMBIAR LA NORMALIZACION MUEVE TODAS LAS HUELLAS UNA VEZ, y eso seria
otro redibujo del pool entero por un cambio que no dibuja. Por eso queda la
version 1 (`VERSION_VIEJA`): `bot/que_cambio.py` (`migrar()`) traduce cada
sello cuyo codigo era la huella VIEJA del codigo de HOY —o sea, nada cambio
segun las reglas de antes— a la nueva. Si ademas cambio algo de verdad, la
vieja no coincide y se redibuja como siempre.

LA VERSION 3: DE LOS ICONOS, SOLO LOS QUE UNA CARTA DIBUJA (15/11/2026)
-------------------------------------------------------------------------
🔴 **Sumar FMS Ceuta redibujo 1.107 cartas de 433 personas.** El ciclo de la
1:52 AM escribio su icono en `datos/iconos_sv.json`, el archivo entra entero
a `DIBUJOS`, asi que cambiaron las cuatro huellas y la madrugada redibujo el
pool entero — y ningun pixel cambio: las cartas leen ese archivo solo por
`comun/escudos.py`, y solo los servidores de `CON_ICONO`. Ceuta no esta. Dlx:
*«Yes, fix it»*.

Ahora del archivo se hashean solo esos (`_iconos_que_dibujan()`). Un servidor
nuevo, o el icono nuevo de uno que va con su silueta (FFA, ACAD, CH…), no
redibuja nada; el de DRA o SR, sí, como siempre.

⚠️ **`CON_ICONO` SE LEE DE `escudos.py`, NO SE COPIA ACA** —una lista copiada
es el bug de las crews—. Y si no se puede leer, se hashea el archivo entero:
se redibuja de mas antes que de menos.

⚠️ **Y `escudos.py` NO SE TOCO PARA ESTO**: vive en la huella de las cuatro, y
cambiarlo la habria movido por otro lado. La version 2 queda como
`VERSION_VIEJA`, asi `migrar()` pasa los sellos sin redibujar.

LA VERSION 4: EL ICONO ES DE QUIEN LO LLEVA, NO DE TODOS (31/12/2026)
----------------------------------------------------------------------
🔴 **Urban cambio su icono tres veces en una noche y el ciclo de la 1:52 AM
dibujo dos horas**: 1.309 cartas de 468 personas, y el siguiente una hora mas.
Seis veces en una semana. Desde el 13/10 las cartas llevan el escudo del
servidor que ELEGISTE, asi que ese icono lo dibujan solo la Temporada y la
Competitiva de quien eligio Urban: seis personas, doce cartas.

`datos/iconos_sv.json` sale de esta huella y el icono entra al sello de cada
uno (`icono()`, que pide `bot/que_cambio.huellas()`). ⚠️ Eso vale mientras un
icono se dibuje SOLO por el servidor elegido: `_quien_dibuja_iconos()` mira
que ninguna otra parte de las cartas lo pida, y el self-check se pone rojo.
"""
import ast
import functools
import hashlib
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

# carta -> las carpetas cuyo codigo la dibuja
CARPETAS = {
    'temporada':   ('01_Temporada', 'comun'),
    'competitivo': ('02_Competitivo', 'comun'),
    'servidor':    ('03_Servidor', 'comun'),
    'pais':        ('04_Pais', 'comun'),
}

# 🔴 `disenos/` SE SALTEA **MENOS CUATRO ARCHIVOS**, Y ESA ES LA PARTE
# QUE IMPORTA. Son 136 scripts de exploracion, y si entraran, cada hoja
# comparativa nueva redibujaria las 138 Servidor. Pero **cuatro de ellos
# son la carta vigente**: `03_Servidor/generar.py` importa `todos_sv`,
# que a su vez importa `los_nueve`, `paneles` y `avatares`.
#
# ⚠️ `todos_sv.py` ES EL MOTOR DE LAYOUT DE LA SERVIDOR viviendo en una
# carpeta que se llama «diseños». La primera version de este archivo
# escribia que *«generar.py no los importa»*, que es falso — o sea que
# tocar el layout de la Servidor no hubiera disparado ningun redibujo,
# justo el bug que esto existe para cerrar. Lo destapo el mismo error de
# la ruta clavada: los tres archivos con la ruta de Windows eran estos.
#
# ⚠️ Se resuelven SIGUIENDO LOS IMPORTS y no con una lista. Una lista de
# cuatro nombres se queda vieja el dia que `todos_sv` importe un quinto.
SALTAR = ('disenos', 'salida', '__pycache__', 'fonts', 'logos_sv',
          'logos_color', 'escudos_cuad', 'fotos', 'banderas',
          'banderas_carta', 'estilos')

# 🔴 LO QUE LA CARTA DIBUJA Y NO ES CÓDIGO: los escudos, las banderas, los
# estilos, las fuentes y el ícono de hoy de cada servidor. Hasta el 25/09/2026
# la huella miraba sólo `.py` y `.css`, así que cambiar el logo de un servidor
# —`datos/iconos_sv.json` lo cambia solo desde ese día— no redibujaba ninguna
# carta ya hecha. Es «una cache que mira los datos no ve el código» un
# escalón más abajo: tampoco veía los dibujos. Lo encontró la revisión de ese
# día.
#
# ⚠️ ENTRAN EN LAS CUATRO: se redibuja de más antes que de menos, y cambian
# una vez cada tanto. Y cuentan como CÓDIGO, así que esperan a la madrugada
# (`bot/madrugada.py`) igual que un cambio de dibujo.
#
# ⚠️ LOS PNG POR SUS BYTES —git no les toca el fin de línea— y los de texto
# normalizados: el `.css` como el resto de los `.css`, el `.json` releído y
# ordenado, así un reordenamiento de claves no redibuja nada.
DIBUJOS = ('comun/escudos_cuad', 'comun/logos_sv', '04_Pais/banderas',
           '04_Pais/banderas_carta', '02_Competitivo/v2/estilos',
           'comun/fonts', 'datos/iconos_sv.json')
EXT_DIBUJO = ('.png', '.svg', '.webp', '.woff2', '.css', '.json')


def dibujos():
    """Las rutas —relativas a BASE, ordenadas— de `DIBUJOS`."""
    out = []
    for rel in DIBUJOS:
        p = os.path.join(BASE, rel)
        if os.path.isfile(p):
            out.append(rel)
        elif os.path.isdir(p):
            out += [rel + '/' + a for a in os.listdir(p)
                    if a.endswith(EXT_DIBUJO) and os.path.isfile(os.path.join(p, a))]
    return sorted(out)


ICONOS = 'datos/iconos_sv.json'
_con_icono_memo = []


def _con_icono():
    """Los servidores cuyo ícono de hoy lee alguna carta (`comun/escudos.CON_ICONO`), o None si no se pudo saber."""
    if not _con_icono_memo:
        con = None
        try:
            if BASE not in sys.path:
                sys.path.insert(0, BASE)
            from comun import escudos as _E
            con = set(_E.CON_ICONO)
        except Exception:                                # noqa: BLE001
            pass
        _con_icono_memo.append(con)
    return _con_icono_memo[0]


_iconos_memo = []


def icono(sv):
    """El ícono de hoy de `sv` (`guild/hash`) si las cartas lo dibujan, o '' si va con silueta. Entra al sello de quien
    ELIGIÓ ese servidor (versión 4: ver arriba). Sin saber cuáles se dibujan, cualquiera: de más antes que de menos."""
    if not _iconos_memo:
        try:
            with open(os.path.join(BASE, ICONOS), encoding='utf-8') as f:
                _iconos_memo.append(json.load(f).get('iconos') or {})
        except (OSError, ValueError, AttributeError):
            _iconos_memo.append({})
    con = _con_icono()
    return str(_iconos_memo[0].get(sv) or '') if con is None or sv in con else ''


#: los únicos archivos de las cartas que piden un ícono de Discord, y los dos por el servidor elegido. `normal_gen.py` es el
#: diseño viejo de la Servidor: sólo corre con `exportar_png.py --viejo`, a mano
CON_ELEGIDO = ('01_Temporada/normal_v3.py', '02_Competitivo/v2/gencomp.py')
DISENO_VIEJO = ('03_Servidor/normal_gen.py',)


def _quien_dibuja_iconos(leer=None):
    """Los archivos que dibujan una carta y piden un ícono de Discord sin estar en `CON_ELEGIDO`. Tiene que dar `[]`."""
    def de_disco(rel):
        with open(os.path.join(BASE, rel), encoding='utf-8') as f:
            return f.read()
    leer = leer or de_disco
    out = []
    for rel in sorted({a for c in CARPETAS for a in archivos(c) if not a.startswith('comun/')}):
        if rel in CON_ELEGIDO or rel in DISENO_VIEJO:
            continue
        for n in ast.walk(ast.parse(leer(rel))) if rel.endswith('.py') else ():
            de = isinstance(n, ast.ImportFrom) and ((n.module or '') == 'comun.escudos'
                                                    or ((n.module or '') == 'comun' and any(a.name == 'escudos' for a in n.names)))
            if de or (isinstance(n, ast.Import) and any(a.name == 'comun.escudos' for a in n.names)):
                out.append(rel)
                break
    return out


def _iconos_que_dibujan(iconos, con):
    """Lo que la huella mira de `iconos_sv.json` (versión 3): sólo los íconos de `con`, ordenados. Ver arriba."""
    return json.dumps({sv: v for sv, v in (iconos or {}).items() if sv in con},
                      sort_keys=True, ensure_ascii=False).encode('utf-8')


def _bytes_dibujo(rel, version=None):
    """El contenido de un dibujo, sin lo que no cambia lo que se ve. `version`: la de la huella (None = `VERSION`)."""
    with open(os.path.join(BASE, rel), 'rb') as f:
        d = f.read()
    if rel == ICONOS and (VERSION if version is None else version) >= 3:
        con = _con_icono()
        try:
            ic = json.loads(d.decode('utf-8')).get('iconos')
        except (ValueError, AttributeError):
            ic = None
        # sin saber cuáles dibuja una carta, el archivo entero: de más antes que de menos
        if con is not None and isinstance(ic, dict):
            return _iconos_que_dibujan(ic, con)
    if rel.endswith('.css'):
        return normalizar(rel, d.decode('utf-8', 'replace')).encode('utf-8')
    if rel.endswith('.json'):
        try:
            return json.dumps(json.loads(d.decode('utf-8')), sort_keys=True,
                              ensure_ascii=False).encode('utf-8')
        except ValueError:
            return d
    return d


# carta -> por donde se entra a dibujarla, para rescatar lo vivo de una
# carpeta salteada
ENTRADA = {'servidor': '03_Servidor/generar.py'}


def _rescatados(carta):
    """Los .py de una carpeta salteada que la carta SI importa."""
    entrada = ENTRADA.get(carta)
    if not entrada:
        return []
    dis = os.path.join(BASE, '03_Servidor', 'disenos')
    if not os.path.isdir(dis):
        return []
    hay = {os.path.splitext(f)[0] for f in os.listdir(dis)
           if f.endswith('.py')}

    def pide(ruta):
        try:
            with open(ruta, encoding='utf-8') as f:
                arbol = ast.parse(f.read())
        except (OSError, SyntaxError):
            return set()
        out = set()
        for n in ast.walk(arbol):
            if isinstance(n, ast.Import):
                out |= {a.name.split('.')[0] for a in n.names}
            elif isinstance(n, ast.ImportFrom) and n.module and not n.level:
                out.add(n.module.split('.')[0])
        return out

    vivos, pila, visto = set(), [os.path.join(BASE, entrada)], set()
    while pila:
        p = pila.pop()
        if p in visto:
            continue
        visto.add(p)
        for m in pide(p):
            if m in hay:
                q = os.path.join(dis, m + '.py')
                if q not in vivos:
                    vivos.add(q)
                    pila.append(q)
    return sorted(os.path.relpath(v, BASE).replace('\\', '/') for v in vivos)


def _sin_docstrings(arbol):
    """El mismo arbol con los docstrings sacados. Muta y devuelve."""
    for n in ast.walk(arbol):
        if isinstance(n, (ast.Module, ast.FunctionDef, ast.AsyncFunctionDef,
                          ast.ClassDef)):
            c = getattr(n, 'body', None)
            if (c and isinstance(c[0], ast.Expr)
                    and isinstance(c[0].value, ast.Constant)
                    and isinstance(c[0].value.value, str)):
                c.pop(0)
    return arbol


#: la normalizacion de hoy, y la de antes (para migrar los sellos sin redibujar: ver arriba). 3 = sólo los íconos que una carta
#: lee; 4 = sin los íconos, que van en el sello de quien los lleva
VERSION = 4
VERSION_VIEJA = 3


def _es_consola(st):
    """¿Esa sentencia SOLO reconfigura la consola? `sys.stdout.reconfigure(...)` (o `stderr`), sola o en un `try` cuyo
    cuerpo no hace otra cosa (y sus `except` tampoco)."""
    def llamada(s):
        if not (isinstance(s, ast.Expr) and isinstance(s.value, ast.Call)):
            return False
        f = s.value.func
        return (isinstance(f, ast.Attribute) and f.attr == 'reconfigure'
                and isinstance(f.value, ast.Attribute) and f.value.attr in ('stdout', 'stderr')
                and isinstance(f.value.value, ast.Name) and f.value.value.id == 'sys')
    if llamada(st):
        return True
    if isinstance(st, ast.Try) and st.body and all(llamada(s) for s in st.body) and not st.orelse and not st.finalbody:
        return all(all(isinstance(s, ast.Pass) or llamada(s) for s in h.body) for h in st.handlers)
    return False


def _es_main(st):
    """¿Es el `if __name__ == '__main__':` de nivel de modulo (sin `else`)?"""
    if not isinstance(st, ast.If) or st.orelse:
        return False
    t = st.test
    return (isinstance(t, ast.Compare) and len(t.ops) == 1 and isinstance(t.ops[0], ast.Eq)
            and isinstance(t.left, ast.Name) and t.left.id == '__name__'
            and len(t.comparators) == 1 and isinstance(t.comparators[0], ast.Constant)
            and t.comparators[0].value == '__main__')


def _sin_lo_que_no_dibuja(arbol):
    """La version 2: sin el bloque `__main__` y sin lo que solo reconfigura la consola. Muta y devuelve."""
    arbol.body = [s for s in arbol.body if not _es_main(s)]
    for n in ast.walk(arbol):
        c = getattr(n, 'body', None)
        if isinstance(c, list) and c:
            resto = [s for s in c if not _es_consola(s)]
            # (un cuerpo no puede quedar vacio: si era SOLO eso, queda un `pass`)
            n.body = resto or [ast.Pass()]
    return arbol


# ⚡ `comun/` es la misma para las cuatro cartas y se analizaba cuatro veces (31/12/2026). La memoria va por el CONTENIDO, no por
# el nombre: un archivo que cambia en el medio se vuelve a analizar
@functools.lru_cache(maxsize=1024)
def normalizar(ruta, datos, version=VERSION):
    """El contenido de ese archivo sin lo que no cambia el dibujo.

    ⚠️ UN `.py` QUE NO PARSEA CUENTA POR SUS BYTES, y no revienta. Un
    archivo roto a medio editar no tiene por que tumbar el ciclo — y
    ademas cambia la huella, que es lo correcto: algo se toco.
    """
    if ruta.endswith('.py'):
        try:
            a = _sin_docstrings(ast.parse(datos))
            return ast.dump(_sin_lo_que_no_dibuja(a) if version >= 2 else a)
        except SyntaxError:
            return datos
    if ruta.endswith('.css'):
        # el CSS no tiene AST a mano: alcanza con sacar comentarios y
        # aplastar el espacio, que es lo unico que se edita sin querer
        # decir nada
        return re.sub(r'\s+', ' ', re.sub(r'/\*.*?\*/', '', datos,
                                          flags=re.S)).strip()
    return datos


# 🔴 ESTE ARCHIVO NO ENTRA EN SU PROPIA HUELLA. Vive en `comun/`, asi
# que sin esto cada vez que se toca la herramienta cambian las cuatro
# huellas y se redibujan 552 cartas — 235 minutos de Actions— por un
# archivo que **no dibuja nada**: ningun generador lo importa, solo lo
# usan `bot/que_cambio.py` y `herramientas/que_pide_cada_carta.py`.
#
# ⚠️ Y ES UNA REGLA, NO UNA LISTA. «El modulo que calcula la huella»
# se resuelve solo con `__file__`; una lista de excepciones a mano es
# justo lo que este repo documenta que se queda vieja y falla callada.
YO = os.path.basename(os.path.abspath(__file__))


def archivos(carta):
    """Las rutas —relativas a BASE, ordenadas— que dibujan esa carta."""
    out = []
    for carp in CARPETAS[carta]:
        d = os.path.join(BASE, carp)
        if not os.path.isdir(d):
            continue
        for raiz, dirs, arcs in os.walk(d):
            dirs[:] = [x for x in dirs if x not in SALTAR]
            for a in arcs:
                if a.endswith(('.py', '.css')) and not (
                        a == YO and os.path.samefile(
                            raiz, os.path.dirname(os.path.abspath(__file__)))):
                    out.append(os.path.relpath(os.path.join(raiz, a), BASE)
                               .replace('\\', '/'))
    return sorted(set(out) | set(_rescatados(carta)))


def de(carta, version=VERSION):
    """La huella del codigo que dibuja esa carta. 12 hex. `version`: la de la normalizacion (ver `VERSION`)."""
    h = hashlib.sha1()
    for rel in archivos(carta):
        try:
            with open(os.path.join(BASE, rel), encoding='utf-8') as f:
                d = f.read()
        except OSError:
            continue
        # ⚠️ LA RUTA TAMBIEN ENTRA. Sin ella, renombrar un archivo o
        # mover una funcion de uno a otro da la misma huella.
        h.update(rel.encode('utf-8'))
        h.update(b'\0')
        h.update(normalizar(rel, d, version).encode('utf-8', 'replace'))
        h.update(b'\0')
    # y los dibujos: ver `DIBUJOS`
    for rel in dibujos():
        if rel == ICONOS and version >= 4:               # el ícono va en el sello de quien lo lleva: ver `icono()`
            continue
        try:
            d = _bytes_dibujo(rel, version)
        except OSError:
            continue
        h.update(rel.encode('utf-8'))
        h.update(b'\0')
        h.update(hashlib.sha1(d).digest())
        h.update(b'\0')
    return h.hexdigest()[:12]


def todas(version=VERSION):
    """{carta: huella} para las cuatro."""
    return {c: de(c, version) for c in CARPETAS}


def _self_check():
    """Que la normalizacion haga lo que dice: ignore forma, vea fondo."""
    casos = [
        ('un comentario', 'x = 1\n', 'x = 1  # hola\n', True),
        ('un docstring', 'def f():\n    return 1\n',
         'def f():\n    """Hace algo."""\n    return 1\n', True),
        ('el docstring del modulo', 'x = 1\n', '"""Titulo."""\nx = 1\n', True),
        ('espacio en blanco', 'x = 1\n', 'x   =   1\n\n\n', True),
        ('un valor', 'x = 1\n', 'x = 2\n', False),
        ('un umbral en un dict', "U = {'S': 62}\n", "U = {'S': 65}\n", False),
        ('un nombre', 'def f():\n    pass\n', 'def g():\n    pass\n', False),
        ('un texto de verdad', "t = 'hola'\n", "t = 'chau'\n", False),
        # la version 2 (19/10/2026): lo que se saca por su forma
        ('la consola (try)', 'import sys\nx = 1\n',
         "import sys\nx = 1\ntry:\n    sys.stdout.reconfigure(encoding='utf-8')\nexcept Exception:\n    pass\n", True),
        ('la consola suelta', 'def f():\n    return 1\n',
         "def f():\n    sys.stderr.reconfigure(errors='replace')\n    return 1\n", True),
        ('el __main__', 'x = 1\n', "x = 1\nif __name__ == '__main__':\n    print(x)\n", True),
        ('un try que hace más', 'x = 1\n',
         "x = 1\ntry:\n    sys.stdout.reconfigure(encoding='utf-8')\n    y = 2\nexcept Exception:\n    pass\n", False),
        ('un __main__ con else', 'x = 1\n', "x = 1\nif __name__ == '__main__':\n    pass\nelse:\n    x = 3\n", False),
        ('verificar() no se va', 'x = 1\n', 'x = 1\ndef verificar():\n    return 1\n', False),
    ]
    mal = 0
    print('\n  la normalizacion de .py')
    for que, a, b, igual in casos:
        na, nb = normalizar('x.py', a), normalizar('x.py', b)
        ok = (na == nb) == igual
        mal += not ok
        print('   %s %-24s %s' % ('✅' if ok else '🔴', que,
                                  'no cambia' if igual else 'CAMBIA'))
    # 🔴 CRLF CONTRA LF, Y NO ES UN DETALLE DE WINDOWS. El repo se edita
    # en Windows —donde git deja CRLF— y el ciclo corre en un runner
    # Linux, donde el checkout los deja en LF. Si eso moviera la huella,
    # el primer ciclo en la nube redibujaria las 552 cartas y despues
    # cada corrida alternaria con la de la maquina local, para siempre.
    # Anda porque `ast` no ve el fin de linea y el `.css` lo aplasta con
    # el resto del espacio, pero eso hay que probarlo, no suponerlo.
    crudo = 'def f():\n    x = 1\n    return x\n'
    for nom, ruta, t in (('.py', 'x.py', crudo),
                         ('.css', 'x.css', '.card {\n  color: red;\n}\n')):
        ok = (normalizar(ruta, t)
              == normalizar(ruta, t.replace('\n', '\r\n'))
              == normalizar(ruta, t.replace('\n', '\r')))
        mal += not ok
        print('   %s %-24s %s' % ('✅' if ok else '🔴',
                                  'CRLF/CR/LF en %s' % nom,
                                  'no cambia' if ok else '🔴 CAMBIA'))

    css = [('un comentario', 'a{color:red}', 'a{color:red}/* x */', True),
           ('un valor', 'a{color:red}', 'a{color:blue}', False)]
    print('\n  la de .css')
    for que, a, b, igual in css:
        ok = (normalizar('x.css', a) == normalizar('x.css', b)) == igual
        mal += not ok
        print('   %s %-24s %s' % ('✅' if ok else '🔴', que,
                                  'no cambia' if igual else 'CAMBIA'))

    # 🖼 LA VERSIÓN 3: un ícono que ninguna carta lee no mueve la huella (15/11/2026, FMS Ceuta: ver arriba)
    print('\n  los íconos de %s' % ICONOS)
    con = _con_icono()
    if not con:
        print('   🔴 no pude leer CON_ICONO de comun/escudos.py: la huella mira el archivo entero')
        mal += 1
    else:
        uno = sorted(con)[0]
        base = {uno: '1/a'}
        for que, otro, igual in (('un servidor que ninguna carta lee', dict(base, ZZZ='9/z'), True),
                                 ('el ícono de %s' % uno, {uno: '1/b'}, False)):
            ok = (_iconos_que_dibujan(base, con) == _iconos_que_dibujan(otro, con)) == igual
            mal += not ok
            print('   %s %-34s %s' % ('✅' if ok else '🔴', que, 'no cambia' if igual else 'CAMBIA'))

    # 🏠 LA VERSIÓN 4: el ícono va en el sello de quien lo lleva, y sólo se dibuja por el servidor elegido (31/12/2026)
    otros = _quien_dibuja_iconos()
    ok = not otros
    mal += not ok
    print('   %s %s' % ('✅' if ok else '🔴', 'un ícono se dibuja sólo por el servidor elegido' if ok else
                        'piden un ícono sin que su sello lo sepa (sumalo en `que_cambio.huellas()`): ' + ', '.join(otros)))
    ok = _quien_dibuja_iconos(lambda r: 'from comun.escudos import escudo' if r == '04_Pais/maqueta.py' else '') == ['04_Pais/maqueta.py']
    mal += not ok
    print('   %s %s' % ('✅' if ok else '🔴', 'y si otra carta empieza a pedirlo, se nota'))
    if con:
        guardado, _iconos_memo[:] = list(_iconos_memo), [{uno: '1/a', 'ZZZ': '9/z'}]
        ok = icono(uno) == '1/a' and icono('ZZZ') == '' and icono('') == ''
        antes4, antes3 = de('temporada'), de('temporada', 3)
        _iconos_memo[:] = guardado
        ok = ok and antes4 != antes3
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', 'el ícono de cada uno, y vacío para los que van con silueta'))

    # ⚠️ QUE NO DE LO MISMO PARA LAS CUATRO. Es el modo de fallar de
    # `huellas()` que ya costo caro: un hash uniforme no se distingue de
    # uno que anda, y sella el estado como bueno para siempre.
    t = todas()
    print('\n  las cuatro huellas')
    for c in sorted(t):
        print('   %-12s %s  · %d archivo(s)' % (c, t[c], len(archivos(c))))
    if len(set(t.values())) != len(t):
        print('   🔴 hay huellas repetidas: algo esta mal')
        mal += 1
    else:
        print('   ✅ las cuatro distintas')

    # ⚠️ QUE ESTE ARCHIVO NO SE HASHEE A SI MISMO. Ver `YO`: si entrara,
    # tocar la herramienta redibujaria las 552 cartas.
    yo = 'comun/' + YO
    dentro = [c for c in CARPETAS if yo in archivos(c)]
    if dentro:
        print('   🔴 %s entra en la huella de %s' % (yo, ', '.join(dentro)))
        mal += 1
    else:
        print('   ✅ %s no entra en su propia huella' % yo)

    # 🔴 Y QUE LO VIVO DE `disenos/` SI ENTRE. `todos_sv.py` es el motor
    # de layout de la Servidor y vive en la carpeta salteada: si se cae
    # del rescate, tocar el layout no redibuja nada.
    sv = archivos('servidor')
    resc = _rescatados('servidor')
    print('\n  lo vivo de disenos/')
    if not resc:
        print('   🔴 no rescató nada: %s no existe o no importa de ahí'
              % ENTRADA.get('servidor'))
        mal += 1
    for r in resc:
        ok = r in sv
        mal += not ok
        print('   %s %s' % ('✅' if ok else '🔴', r))
    hay = len([f for f in os.listdir(os.path.join(BASE, '03_Servidor',
                                                  'disenos'))
               if f.endswith('.py')])
    print('   (de %d .py en disenos/, %d son la carta y %d exploración)'
          % (hay, len(resc), hay - len(resc)))
    # y que la exploracion NO entre
    cuela = [f for f in sv if '/disenos/' in f and f not in resc]
    if cuela:
        print('   🔴 se coló exploración: %s' % ', '.join(cuela[:3]))
        mal += 1
    return mal


if __name__ == '__main__':
    if '--que' in sys.argv:
        for c in sorted(CARPETAS):
            a = archivos(c)
            print('\n══ %s · %d archivo(s) ══' % (c.upper(), len(a)))
            for r in a:
                print('   %s' % r)
        sys.exit(0)
    print('\n══ LA HUELLA DEL CODIGO QUE DIBUJA ══')
    sys.exit(1 if _self_check() else 0)
