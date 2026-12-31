# -*- coding: utf-8 -*-
"""EL CIERRE DE LA TEMPORADA, ENSAYADO ANTES DE QUE PASE.

    python herramientas/ensayo_cierre.py           qué hace cada pieza antes y después de esa medianoche
    python herramientas/ensayo_cierre.py --auto    lo mismo, y sale con 1 si alguna no hace lo que tiene que hacer

El hermano de `ensayo_arranque.py` (31/12/2026). A la medianoche del este cambian solas muchas cosas a la vez y nadie está
mirando: cada pieza tiene su self-check con SU fecha, y esto le pregunta a todas con la MISMA, la de `comun/temporada.py`.

🔑 LA FECHA NO ESTÁ ESCRITA ACÁ. Sale de `FECHAS`; si se mueve, se cambia ahí, se despliega el Worker y se corre de nuevo.
La única copia es `FIN` de `bot/cuenta_atras.js` (un Worker no lee Python), y acá se compara.

⚠️ NO ESCRIBE NADA: ni `datos/`, ni R2, ni Discord. Sólo lee y pregunta con `ahora=`.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (BASE, os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), os.path.join(BASE, 'herramientas')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

from comun import temporada as T      # noqa: E402
from ensayo_arranque import et        # noqa: E402

UTC = dt.timezone.utc
MAL = []


def ok(bien, que, detalle=''):
    if not bien:
        MAL.append(que)
    print('   %s %s%s' % ('✅' if bien else '🔴', que, ('  · ' + str(detalle)[:150]) if detalle != '' else ''))


def lo_que_suma(antes, desp):
    """Una llave publicada un minuto antes suma; la de un minuto después se guarda y no suma."""
    import espejo_t1 as EJ
    import most_wanted as MW
    fila = lambda n, t: [str(n), t.strftime('%d/%m/%Y')] + [''] * 8  # noqa: E731
    van = EJ.solo_temporada([fila(1, antes), fila(2, desp)], instantes={1: antes, 2: desp})
    ok([f[0] for f in van] == ['1'], 'un evento de antes suma a la temporada y uno de después no')
    ok(T.cuenta(antes) and not T.cuenta(desp) and T.cerro(desp) and not T.cerro(antes), 'la misma cuenta, en `comun/temporada.py`')
    ok(MW.siguiente(antes) is None and MW.siguiente(desp) is None, 'nadie vota un Elegido para una lista que no va a salir')


def los_lunes(fin, antes, desp):
    """El mensaje del lunes, los multiplicadores y el ×2."""
    import encuestas as EN
    import foros_dra as FD
    import lunes as LU
    import most_wanted as MW
    import multiplicadores as MU
    pid, ini, fin_mw = MW.periodo(antes, 'semana')
    ok(fin_mw == fin, 'el último Most Wanted cierra con la temporada', et(fin_mw))
    ok(MW._descanso(desp) and not MW._descanso(antes), 'y después descansa')
    ok(EN.x2(antes) is None and EN.x2(desp) is None, 'no se vota un ×2 que no va a sumar')
    ok(FD.multiplicadores(desp) == {}, 'el foro de DRA no enseña multiplicadores')
    lunes = fin + dt.timedelta(hours=11, minutes=5)
    p = MU.periodo(lunes)
    sem = {'id': p[0], 'inicio': p[1].isoformat(), 'fin': p[2].isoformat(), 'sv': {'FFA': 2, 'DRA': 1.5},
           'dorado': {'sv': 'FFA', 'desde': (p[1] + dt.timedelta(days=2)).isoformat()}}
    tit, ls = LU.armar({'semanas': [sem]}, lunes, {'actual': {'buscados': [{'n': 'Alguien', 'valor': 9}]}})
    txt = '\n'.join(ls)
    ok(ls and 'Pretemporada' in txt and not re.search(r'×2|dorado|Todo vale para la Temporada|Alguien', txt),
       'el lunes dice que es pretemporada y no promete nada que no suma', '%s · %s' % (et(lunes), tit))


def lo_que_se_guarda(fin):
    """La copia de los pools y la gala."""
    import cerrar_pools as CP
    import mes_awards as MA
    v = CP.ventana(T.ACTUAL)
    ok(v and v[0] < fin < v[1] and CP.toca(fin + dt.timedelta(minutes=30), v, True) == 'ventana',
       'la copia de los números finales se rehace esa noche', '%s → %s' % (et(v[0]), et(v[1])))
    ok(CP.toca(fin + dt.timedelta(hours=12), v, False) == 'tarde', 'y si esa noche no corrió nada, la saca la primera corrida de la mañana')
    nom, abre, cierra = MA.tiempos_gala(T.ACTUAL)
    ok(fin <= nom <= abre < cierra, 'la gala nomina y vota después del cierre', '%s · se vota hasta %s' % (et(nom), et(cierra)))


def el_worker(fin, antes, desp):
    """Las cuentas de la página y del Worker, que son otras: las hace JavaScript."""
    ms = lambda t: int(t.timestamp() * 1000)  # noqa: E731
    ini, ultimo = T.FECHAS[T.ACTUAL]
    js = ("import {FIN, nombreCuenta} from './bot/cuenta_atras.js'; import * as P from './bot/pretemporada.js';"
          "const f = %s; console.log(JSON.stringify({fin: FIN, nom: [nombreCuenta(%d), nombreCuenta(%d)],"
          "pre: [P.enPretemporada(f, %d), P.enPretemporada(f, %d)], cierre: P.cierreMs(f), txt: P.cierreTxt(f)}))"
          % (json.dumps({'arranca': ini, 'termina': ultimo}), ms(antes), ms(desp), ms(antes), ms(desp)))
    try:
        r = subprocess.run(['node', '--input-type=module', '-e', js], cwd=BASE, capture_output=True, text=True,
                           encoding='utf-8', errors='replace', timeout=60)
        d = json.loads(r.stdout.strip().splitlines()[-1])
    except (OSError, ValueError, IndexError, subprocess.SubprocessError) as e:
        ok(False, 'no pude preguntarle a los .js', e)
        return
    ok(d['fin'] == ms(fin), 'la cuenta atrás de DRA termina a la misma hora')
    ok('minutos' in d['nom'][0] and 'terminada' in d['nom'][1], 'su canal pasa a «temporada terminada»', ' → '.join(d['nom']))
    ok(d['pre'] == [False, True] and d['cierre'] == ms(fin), 'la página pasa sola a pretemporada')
    ok(d['txt'] == T.cierre_txt(), 'y las dos dicen el mismo día', d['txt'])


def main():
    print('\n══ EL CIERRE DE LA TEMPORADA, ENSAYADO ══\n')
    if not T.fin():
        print('   la temporada %s no tiene fecha de cierre' % T.ACTUAL)
        return 0
    fin = T.instante(T.fin())
    falta = (fin - dt.datetime.now(UTC)).total_seconds() / 3600
    print('   la %s cierra %s (%s)\n' % (T.ACTUAL.upper(), et(fin), 'faltan %.0f horas' % falta if falta > 0 else 'YA CERRÓ'))
    antes, desp = fin - dt.timedelta(minutes=1), fin + dt.timedelta(minutes=1)
    for titulo, f, a in (('lo que suma', lo_que_suma, (antes, desp)), ('la última semana y el lunes', los_lunes, (fin, antes, desp)),
                         ('lo que se guarda', lo_que_se_guarda, (fin,)), ('la página y Discord', el_worker, (fin, antes, desp))):
        print('── %s ──' % titulo)
        try:
            f(*a)
        except Exception as e:                           # noqa: BLE001  que una pieza rota no esconda las demás
            ok(False, titulo + ': se rompió al preguntarle', '%s: %s' % (type(e).__name__, e))
        print('')
    print('   ' + ('🔴 %d cosa(s) no hacen lo que tienen que hacer' % len(MAL) if MAL else 'todo cambia a la misma hora'))
    return 1 if MAL else 0


if __name__ == '__main__':
    sys.exit(main())
