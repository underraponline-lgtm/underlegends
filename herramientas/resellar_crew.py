# -*- coding: utf-8 -*-
"""🛡️ Resellar las cartas al publicar las piezas nuevas de los escudos de crew (`comun/logo_crew.py`), sin redibujar a nadie.

    python herramientas/resellar_crew.py                    cuenta y no escribe nada
    python herramientas/resellar_crew.py --base <commit>    contra qué código (por defecto, `origin/main`)
    python herramientas/resellar_crew.py --aplicar          escribe `datos/cartas_selladas.json`
    python herramientas/resellar_crew.py --comprobar        antes de subir: ¿este paquete redibuja a alguien? Sale con 1 si sí

`logo_crew.py` vive en `comun/`, así que le mueve la huella de código a las cuatro cartas de todos. Los escudos que ya
existían salen iguales (medido el 27/12/2026: los de 13 crews, 45 raperos y 843 códigos), así que se pasa el sello de la
huella de antes a la de hoy con `que_cambio.migrar()`: SÓLO los que tenían la de antes. Uno con otra huella es una carta
que ya esperaba su redibujo por otra cosa, y lo sigue esperando.

⚠️ Si entre la base y lo que hay en disco cambió OTRO archivo que dibuja cartas, se frena: ese cambio no se midió acá, y
resellarlo dejaría cartas viejas sin que nada avise.

⚠️ CUÁNDO: lo ÚLTIMO antes de subir, con `main` recién mezclado y entre corridas del ciclo (:22 y :52), que escribe ese mismo
archivo. Parte siempre de los sellos de la base, no de los del disco: correrlo otra vez con un `main` más nuevo da bien. Va en el
mismo push que el código: si el código llega solo, el ciclo que corra en el medio redibuja las cartas de todos.
🔁 Si el push se rechaza porque `main` avanzó: mezclar de nuevo (en ese archivo, cualquiera de los dos lados), `--aplicar`,
`--comprobar` y subir. Nunca acomodar el conflicto a mano.

↩️ Para volver atrás, después del `git revert`: lo mismo, con `--base <el commit que estaba publicado>`.
"""
import io
import json
import os
import subprocess
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [BASE, os.path.join(BASE, 'bot'), os.path.join(BASE, 'herramientas')]
MIO = 'comun/logo_crew.py'


def ajenos(cambiados, dibujan):
    """Los archivos cambiados que dibujan cartas y no son el de los escudos."""
    return sorted(f for f in cambiados if f in dibujan and f != MIO)


def main():
    import que_cambio as QC
    from comun import huella_codigo as HC
    from resellar_estilos import huellas_de
    ref = sys.argv[sys.argv.index('--base') + 1] if '--base' in sys.argv else 'origin/main'
    r = subprocess.run(['git', 'diff', '--name-only', ref], cwd=BASE, capture_output=True, text=True, encoding='utf-8', check=True)
    otros = ajenos(r.stdout.split('\n'), {f.replace('\\', '/') for c in HC.CARPETAS for f in HC.archivos(c)})
    if otros:
        print('   ❌ además de los escudos cambió esto, que también dibuja cartas:\n      ' + '\n      '.join(otros)
              + '\n   No resello: hay que ver si esas cartas cambian.')
        return 1
    viejo, nuevo = huellas_de(ref), HC.todas()
    rel = os.path.relpath(QC.SELLO, BASE).replace('\\', '/')
    d = json.loads(subprocess.run(['git', 'show', ref + ':' + rel], cwd=BASE, capture_output=True, check=True).stdout.decode('utf-8'))
    antes, despues = d['cartas'], QC.migrar(d['cartas'], viejo, nuevo)
    print('   carta        se resellan   ya esperaban otra cosa')
    for c in nuevo:
        con = [q for q in antes if antes[q].get(c)]
        si = sum(despues[q][c] != antes[q][c] for q in con)
        print('   %-12s %8d %14d   %s -> %s' % (c, si, len(con) - si, viejo.get(c), nuevo[c]))
    if '--comprobar' in sys.argv:
        with io.open(QC.SELLO, encoding='utf-8') as f:
            hoy = json.load(f)['cartas']
        mal = [(q, c) for q in set(despues) | set(hoy) for c in nuevo if (despues.get(q) or {}).get(c) != (hoy.get(q) or {}).get(c)]
        print('\n   %s cartas que se redibujarían o cuyo sello no es el de %s: %d%s' % (
            '❌' if mal else '✅', ref, len(mal), '. Corre `--aplicar` otra vez' if mal else ''))
        return 1 if mal else 0
    if '--aplicar' in sys.argv:
        d['cartas'] = despues
        with io.open(QC.SELLO, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(d, f, ensure_ascii=False, indent=1, sort_keys=True)
        print('\n   ✅ escribí %s: va en el mismo commit que el código' % os.path.relpath(QC.SELLO, BASE))
    else:
        print('\n   (sólo la cuenta: `--aplicar` escribe el sello)')
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    sys.exit(main())
