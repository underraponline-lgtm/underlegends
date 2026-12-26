"""🔁 DÓNDE SE REPITE CADA BEAT, PARA EL CYPHER DE ULAYA (25/12/2026): escribe grabador/voz/beats/cypher.json.

    python herramientas/cypher_beats.py             mide y dice, sin escribir
    python herramientas/cypher_beats.py --guardar   y además escribe la lista
    python herramientas/cypher_beats.py --probar    el self-check (sin archivos)

Los beats son los de las historias (web/src/beats_lista.json, con permiso y su crédito; los baja herramientas/beats_historias.py):
42 segundos con un fundido al final. Repetidos tal cual, en un cypher se cortaría la música cada 42 segundos. Un beat se
repite solo (cuatro u ocho compases iguales), así que se busca DÓNDE: el punto `fin` donde vuelve a sonar lo mismo que en `ini`.
El grabador (grabador/cypher.js) vuelve de `fin` a `ini` y no se nota. El que no se repite limpio (`PARECIDO`) no entra.

⚠️ Sólo mira los archivos de bot/paginas/beats/: no baja nada. Si alguien pide salir, se saca de beats_lista.json y se corre esto.
"""
import json
import os
import subprocess
import sys

import numpy as np

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LISTA = os.path.join(BASE, 'web', 'src', 'beats_lista.json')
PERMISOS = os.path.join(BASE, 'datos', 'beatmakers.json')
SONIDO = os.path.join(BASE, 'bot', 'paginas', 'beats')
SALE = os.path.join(BASE, 'grabador', 'voz', 'beats', 'cypher.json')
#: los del cypher central: boombap (los otros estilos ya tienen su sala)
ESTILO = 'boombap'
HZ = 11025
#: el pedazo que se compara, desde dónde, y lo menos que puede durar la vuelta
VENTANA_S, INI_S, VUELTA_MIN_S = 4.0, 1.0, 12.0
#: 1 = idéntico. Con menos que esto la vuelta se oye
PARECIDO = 0.9


def vuelta(x, hz=HZ):
    """(ini, fin, parecido): `x[fin:]` suena como `x[ini:]`. De las parecidas, la vuelta más larga. Pura."""
    a, n = int(INI_S * hz), int(VENTANA_S * hz)
    molde = x[a:a + n]
    desde = a + int(VUELTA_MIN_S * hz)
    hasta = len(x) - int(0.6 * hz)              # sin el fundido del final
    zona = x[desde:hasta]
    if len(zona) <= n or not np.any(molde):
        return None
    largo = 1 << int(np.ceil(np.log2(len(zona) + n)))
    cruz = np.fft.irfft(np.fft.rfft(zona, largo) * np.conj(np.fft.rfft(molde, largo)), largo)[:len(zona) - n]
    suma = np.concatenate([[0.0], np.cumsum(zona.astype(np.float64) ** 2)])
    r = cruz / np.sqrt(np.maximum(suma[n:n + len(cruz)] - suma[:len(cruz)], 1e-9) * float(np.dot(molde, molde)))
    tope = float(r.max())
    k = int(np.flatnonzero(r >= tope - 0.03)[-1])
    k = max(0, k - hz // 50) + int(np.argmax(r[max(0, k - hz // 50):k + hz // 50]))
    return a / hz, (desde + k) / hz, float(r[k])


def leer(ruta):
    p = subprocess.run(['ffmpeg', '-v', 'error', '-threads', '2', '-i', ruta, '-ac', '1', '-ar', str(HZ), '-f', 'f32le', '-'],
                       capture_output=True, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32)


def texto(ruta):
    """Un archivo del repo, esté o no en esta copia (las copias livianas no bajan todo)."""
    if os.path.exists(ruta):
        with open(ruta, encoding='utf-8') as f:
            return f.read()
    return subprocess.run(['git', '-C', BASE, 'show', 'HEAD:' + os.path.relpath(ruta, BASE).replace(os.sep, '/')],
                          capture_output=True, check=True, text=True, encoding='utf-8').stdout


def armar():
    no = {b['nombre'].lower() for b in json.loads(texto(PERMISOS))['beatmakers'] if b.get('no_usar')}
    van = []
    for b in json.loads(texto(LISTA))[ESTILO]:
        if b['b'].lower() in no:
            print('  afuera (no_usar):', b['b'])
            continue
        v = vuelta(leer(os.path.join(SONIDO, b['a'])))
        entra = v is not None and v[2] >= PARECIDO
        print('  %s %-38s %s' % ('✅' if entra else '· ', b['a'], '%.2f a %.2f s, parecido %.2f' % v if v else 'no se pudo'))
        if entra:
            van.append({'archivo': b['a'], 'titulo': b['t'], 'beatmaker': b['b'], 'fuente': b['u'],
                        'ini': round(v[0], 4), 'fin': round(v[1], 4)})
    return van


def probar():
    azar = np.random.default_rng(7)
    compas = azar.normal(size=int(9.37 * HZ)).astype(np.float32)
    x = np.tile(compas, 5)[:42 * HZ]
    ini, fin, r = vuelta(x)
    assert r > 0.99 and abs((fin - ini) / 9.37 - round((fin - ini) / 9.37)) < 1e-3, (ini, fin, r)
    assert fin - ini >= VUELTA_MIN_S and fin + VENTANA_S < 42, (ini, fin)
    assert vuelta(azar.normal(size=42 * HZ).astype(np.float32))[2] < PARECIDO, 'lo que no se repite no entra'
    assert vuelta(np.zeros(42 * HZ, dtype=np.float32)) is None and vuelta(x[:5 * HZ]) is None
    print('✅ cypher_beats: encuentra la vuelta y deja afuera lo que no se repite')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if '--probar' in sys.argv:
        probar()
        sys.exit()
    van = armar()
    print('%d beats de %d beatmakers se repiten limpio' % (len(van), len({b['beatmaker'] for b in van})))
    if '--guardar' in sys.argv:
        with open(SALE, 'w', encoding='utf-8', newline='\n') as f:
            f.write('[\n' + ',\n'.join(' ' + json.dumps(b, ensure_ascii=False) for b in van) + '\n]\n')
        print('escrito', os.path.relpath(SALE, BASE))
