"""Un nombre corto suelto en el estilo de una pagina le pega a TODAS.

Las hojas de `web/src/nueva` se suman al mismo shadow root en el orden en que
la persona visita las paginas, y **no se sacan**. Asi que `.gr2{position:
absolute;width:9px}` del calendario de Eventos encogia la ruleta a 9 px, y solo
si antes habias pasado por Eventos: abriendo cada pagina sola no se ve nunca
(30/12/2026: la ruleta vacia, la gala de Ligas a pantalla completa despues de
la Tienda y un renglon de la Entrada tambien).

La regla: en la hoja de una pagina, un selector que sea UNA clase sin guion no
va suelto si ese nombre tambien se usa en un `.jsx` que no es de esa pagina.
Se arregla con el prefijo de la pagina (`.ev-g2`) o con `:where(main).tt`, que
pesa lo mismo.

    python herramientas/estilos_sueltos.py          # la lista
    python herramientas/estilos_sueltos.py --auto   # corta si hay uno nuevo
"""
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent / 'web' / 'src' / 'nueva'
# de todos: estas hojas estan siempre puestas y su orden no cambia
COMUNES = {'base.css', 'flotantes.css', 'ventana.css', 'historias.css', 'carga.css'}
PESA = re.compile(r'(?:^|;)\s*(?:position|display|width|height|min-height|max-width|inset|left|right|top|bottom|'
                  r'transform|translate|scale|opacity|grid|flex|padding|margin|clip-path|overflow)[a-z-]*\s*:')


def reglas(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    i = ini = 0
    while i < len(css):
        if css[i] == '{':
            sel = css[ini:i].strip()
            if not sel.startswith('@'):
                fin = css.index('}', i)
                yield sel, css[i + 1:fin]
                i = fin
            ini = i + 1
        elif css[i] == '}':
            ini = i + 1
        i += 1


def familia(p):
    return p.stem.split('_')[0]


def usa(texto, clase):
    """`clase` entre las palabras de un className (en texto o en una expresion)."""
    for m in re.finditer(r'className=(?:"([^"]*)"|\{((?:[^{}]|\{[^{}]*\})*)\})', texto):
        trozos = [m[1]] if m[1] is not None else re.findall(r"['\"`]([^'\"`]*)['\"`]", m[2])
        if any(clase in re.split(r'[\s${}]+', t) for t in trozos):
            return True
    return False


def buscar():
    jsx = {p: p.read_text(encoding='utf-8') for p in RAIZ.rglob('*.jsx')}
    trae = {}
    for p, t in jsx.items():
        for h in re.findall(r"from '([^']+\.css)(?:\?[^']*)?'", t):
            trae.setdefault((p.parent / h).resolve(), set()).add(familia(p))
    mal = {}
    for hoja in RAIZ.rglob('*.css'):
        if hoja.name in COMUNES:
            continue
        duenos = trae.get(hoja.resolve(), set()) | {familia(hoja)}
        for sel, cuerpo in reglas(hoja.read_text(encoding='utf-8')):
            if not PESA.search(cuerpo):
                continue
            for uno in re.split(r',(?![^(]*\))', sel):
                m = re.fullmatch(r'\s*\.([a-zA-Z][a-zA-Z0-9]*)\s*', uno)
                if not m:
                    continue
                fuera = sorted(p.name for p, t in jsx.items() if familia(p) not in duenos and usa(t, m[1]))
                if fuera:
                    mal[(hoja.name, m[1])] = fuera
    return mal


def main():
    mal = buscar()
    for (hoja, clase), fuera in sorted(mal.items()):
        print(f'  .{clase} suelto en {hoja}, y tambien lo usa {", ".join(fuera[:5])}')
    print(f'{len(mal)} nombres sueltos que le pegan a otra pagina' if mal else 'ningun nombre suelto le pega a otra pagina')
    if '--auto' in sys.argv and mal:
        sys.exit(1)


if __name__ == '__main__':
    main()
