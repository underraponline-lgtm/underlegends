# -*- coding: utf-8 -*-
"""✋ LOS AJUSTES DE PUNTOS DE TEMPORADA: una fila de `Resultados` que suma puntos y NO es haber jugado.

    python sheet/ajustes_mano.py --auto      el self-check

Dlx, 01/12/2026 («haz todos»), a «Puntos de Temporada a mano» en el panel «A mano» del Dashboard. La auditoría de las
pandillas encontró gente a la que le deben puntos que una relectura no arregla (llaves viejas sin la final): GHV +312
en la #593 (pasó con su equipo y no siguió). Lo aplica `bot/a_mano.py` como una fila más del evento:

    [593, '08/11', 'FFA', '16+', 'GHV', 'cr', 'Ajuste', 312, '', 312, 'A mano: <motivo> (Dlx, 01/12/2026) · am-…']

⚠️ CUENTA COMO PUNTOS Y NADA MÁS. No es un evento jugado: ni `Ev`, ni podios, ni la racha, ni el servidor donde más
jugó, ni «Volvé», ni el Competitivo. Por eso `espejo_t1.fuente('Resultados')` NO las da (`sin_ajustes()`): cada lector
de `Resultados` pregunta por eventos, y el único que las pide es la Temporada (`rankings.agregar()`, que las suma tal
cual, sin el multiplicador de la semana: lo que Dlx escribió es lo que se suma).

⚠️ SOBREVIVEN AL RECÁLCULO DE SU EVENTO. `resultados.reescribir()` saca todas las filas de un evento y pone las nuevas;
sin `reescribir_evento()` el ajuste se iba con la primera relectura de esa llave. Se van sólo si el evento entero sale
(«no cuenta», `procesar_entrada.sacar_descartados()`): puntos debidos de un evento que no cuenta no se deben.
"""
import re

#: lo que va en la columna `Posición`
POSICION = 'Ajuste'
#: el id del pedido de «A mano», en la nota: es lo que hace que se aplique una sola vez
_ID = re.compile(r'\bam-[a-z0-9]{8,32}\b')


def es_ajuste(f):
    """¿Esta fila de `Resultados` es un ajuste? (la `Posición`, columna 7)."""
    return bool(f) and len(f) > 6 and str(f[6]).strip() == POSICION


def sin_ajustes(filas):
    """Las filas de `Resultados` que son eventos jugados."""
    return [f for f in filas or [] if not es_ajuste(f)]


def id_de(f):
    """El id del pedido de «A mano» que dejó ese ajuste (`''` si no tiene)."""
    m = _ID.search(str(f[10]) if len(f) > 10 else '')
    return m.group(0) if m else ''


def reescribir_evento(viejas, nums, nuevas, sacar_ajustes=False):
    """La tabla sin las filas de los eventos `nums`, con `nuevas` al final y, detrás de ellas, los ajustes que esos
    eventos ya tenían (los que `nuevas` no trae ya, por su id). Con `sacar_ajustes`, los ajustes se van con su evento.
    Pura: lo usa `resultados.reescribir()` para `Resultados`."""
    nums = {str(n).strip() for n in nums}
    quedan, ajustes = [], []
    for f in viejas:
        if str(f[0]).strip() not in nums:
            quedan.append(f)
        elif es_ajuste(f) and not sacar_ajustes:
            ajustes.append(f)
    ya = {id_de(f) for f in nuevas if es_ajuste(f)} - {''}
    return quedan + [list(f) for f in nuevas] + [f for f in ajustes if not id_de(f) or id_de(f) not in ya]


def fila(ev_filas, quien, cc, puntos, nota):
    """La fila del ajuste, con la fecha, el servidor y la escala de su evento (`ev_filas`: las filas que ya tiene).
    `MW pts` vacío y `Puntos sin MW` = `Puntos`, como una fila sin Most Wanted."""
    f0 = list(ev_filas[0]) + [''] * 4
    return [f0[0], f0[1], f0[2], f0[3], quien, cc or '', POSICION, int(puntos), '', int(puntos), nota]


def _self_check():
    print('\n══ ✋ LOS AJUSTES DE TEMPORADA ══\n')
    mal = 0

    def ok(c, que, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', que, ('\n      ' + str(extra)[:300]) if (extra and not c) else ''))

    a = [593, '08/11', 'FFA', '16+', 'Oasis', 'cl', 'Campeón', 10000, '', 10000]
    b = [593, '08/11', 'FFA', '16+', 'Tam', 've', 'Semifinal', 2625, '', 2625]
    aj = fila([a, b], 'GHV', 'cr', 312, 'A mano: pasó con su equipo (Dlx, 01/12/2026) · am-abcdefgh12')
    otro = [594, '08/11', 'DRA', '8-15', 'Ceko', 'cl', 'Campeón', 5000, '', 5000]
    ok(aj == [593, '08/11', 'FFA', '16+', 'GHV', 'cr', 'Ajuste', 312, '', 312,
              'A mano: pasó con su equipo (Dlx, 01/12/2026) · am-abcdefgh12'] and es_ajuste(aj) and not es_ajuste(a)
       and id_de(aj) == 'am-abcdefgh12' and id_de(a) == '', 'la fila: la del evento, «Ajuste», sin MW y el id en la nota', aj)
    ok(sin_ajustes([a, aj, b]) == [a, b], 'los lectores de eventos no la ven')
    t = reescribir_evento([a, b, aj, otro], [593], [a])
    ok(t == [otro, a, aj], 'releer el evento: sus filas nuevas y el ajuste detrás, los otros eventos como estaban', t)
    ok(reescribir_evento(t, [593], [a]) == t, 'releerlo otra vez da lo mismo (no se duplica)')
    ok(reescribir_evento([a, aj, otro], [593], [a, aj]) == [otro, a, aj], 'si las nuevas ya traen ese ajuste, no se repite')
    ok(reescribir_evento([a, aj, otro], [593], [], sacar_ajustes=True) == [otro], 'el evento que no cuenta se lleva su ajuste')
    ok(reescribir_evento([a, aj, otro], [594], [otro]) == [a, aj, otro], 'releer otro evento no lo toca')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


if __name__ == '__main__':
    import sys
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    raise SystemExit(1 if _self_check() else 0)
