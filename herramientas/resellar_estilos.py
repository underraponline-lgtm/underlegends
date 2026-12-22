# -*- coding: utf-8 -*-
"""🎭 Resellar las cartas al publicar los estilos de juego en las cuatro (22/12/2026), sin redibujar a todo el pool.

    python herramientas/resellar_estilos.py                    cuenta y no escribe nada
    python herramientas/resellar_estilos.py --base <commit>    contra qué código (por defecto, `origin/main`)
    python herramientas/resellar_estilos.py --aplicar          escribe `datos/cartas_selladas.json`

El dibujo de los estilos vive en `comun/`, así que le mueve la huella de código a las cuatro cartas de todos, y a quien
no tiene estilos no le cambia ni un píxel (medido: 8 personas, 32 cartas, idénticas). Esto pasa esos sellos de la huella
de antes a la de hoy, con la regla de `que_cambio.migrar()`: SÓLO los que tenían la de antes. Un sello con otra huella es
una carta que ya esperaba su redibujo por otra cosa, y lo sigue esperando.

⚠️ Quien tiene estilos NO se resella: sus cuatro cartas se dibujan de nuevo. Sale de `datos/estilos.json`.

⚠️ CUÁNDO: con el código ya mezclado con el `main` de ese momento —el ciclo escribe ese mismo archivo— y entre corridas,
no a las :22 ni a las :52. El archivo se commitea junto con el código: si el código llega solo, el ciclo que corra en el
medio ve cambiadas las cartas de todos.

↩️ PARA VOLVER ATRÁS también: después del `git revert`, con `--base <el commit que estaba publicado>`, pasa los sellos al
código de antes. El revert borra este archivo: guardarse una copia y ponerla en `herramientas/` para correrla.
"""
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path[:0] = [BASE, os.path.join(BASE, 'bot')]
CARPETAS = ('01_Temporada', '02_Competitivo', '03_Servidor', '04_Pais', 'comun', 'datos/iconos_sv.json')


def huellas_de(ref):
    """La huella de código de las cuatro cartas en `ref`, calculada con el código de `ref`."""
    tar = subprocess.run(['git', 'archive', ref, *CARPETAS], cwd=BASE, capture_output=True, check=True).stdout
    with tempfile.TemporaryDirectory() as d:
        with tarfile.open(fileobj=io.BytesIO(tar)) as t:
            t.extractall(d, filter='data')
        r = subprocess.run([sys.executable, '-c', 'import json;from comun import huella_codigo as H;print(json.dumps(H.todas()))'],
                           cwd=d, capture_output=True, text=True, encoding='utf-8', check=True)
    return json.loads(r.stdout.strip().splitlines()[-1])


def main():
    import que_cambio as QC
    try:
        from comun import estilos_juego as EJ
    except ImportError:                     # al volver atrás: hasta el 22/12/2026 vivía en la carpeta de la Competitiva
        sys.path.append(os.path.join(BASE, '02_Competitivo', 'v2'))
        import estilos_juego as EJ
    from comun import huella_codigo as HC
    from comun.claves import clave
    ref = sys.argv[sys.argv.index('--base') + 1] if '--base' in sys.argv else 'origin/main'
    viejo, nuevo = huellas_de(ref), HC.todas()
    for c in nuevo:
        print('   %-12s %s -> %s%s' % (c, viejo.get(c), nuevo[c], '' if viejo.get(c) != nuevo[c] else '   (igual)'))
    with io.open(QC.SELLO, encoding='utf-8') as f:
        d = json.load(f)
    antes = d['cartas']
    con = {q for q in antes if EJ.de(clave(q))}
    pasados = QC.migrar(antes, viejo, nuevo)
    d['cartas'] = {q: (antes[q] if q in con else pasados[q]) for q in antes}
    print('\n   carta        se resellan   se redibujan   ya esperaban otra cosa')
    tot = [0, 0, 0]
    for c in nuevo:
        fila = [0, 0, 0]
        for q, cs in antes.items():
            v = cs.get(c)
            if v:
                fila[1 if q in con else 0 if d['cartas'][q][c] != v or viejo.get(c) == nuevo[c] else 2] += 1
        tot = [a + b for a, b in zip(tot, fila)]
        print('   %-12s %8d %14d %14d' % (c, *fila))
    print('   %-12s %8d %14d %14d' % ('TOTAL', *tot))
    cam = QC.camisetas(sorted(con))
    print('\n   con estilos: %d personas con carta. Sus camisetas de otros servidores van con la Servidor: %d más'
          % (sum(1 for q in con if antes[q]), sum(len(cam[q]) for q in con if antes[q].get('servidor'))))
    if '--aplicar' in sys.argv:
        with io.open(QC.SELLO, 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, indent=0, sort_keys=True)
        print('\n   ✅ escribí %s: va en el mismo commit que el código' % os.path.relpath(QC.SELLO, BASE))
    else:
        print('\n   (sólo la cuenta: `--aplicar` escribe el sello)')


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    main()
