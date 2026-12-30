# -*- coding: utf-8 -*-
"""👁️ LOS NOMBRES EN VIGILANCIA: lo que hoy no se puede decidir se MIRA hasta que se pueda.

    python bot/vigilancia.py --auto          el self-check
    python bot/vigilancia.py                 a quién se mira hoy y qué falta (no escribe)
    (lo corre `bot/decidir_aprende.corrida()`, en el paso 2d del ciclo)

🔑 Dlx, 19/12/2026, por «dante» (#543): *«cuando pasan estas dudas, que la IA lo agregue a una lista donde supervisa a esos
usuarios y a ese nombre, si es que aparece alguna vez… y se asegura si es que Dante se repite o no. Entiendo muy bien la razón por
la cual dudas, porque a veces hay gente que inscribe a otras personas… Hay que saber muy bien el contexto»*.

QUÉ ENTRA (solo): cada «¿quién es «X»?» abierto que no se contestó, con sus hipótesis (los candidatos del modelo); y cada cuenta
que se anota sola con un nombre que la llave le cargó a OTRO en los últimos `DIAS` días (`choques()`: así era «dante»). Y lo que se
deja a mano en `datos/vigilar.json` (`fijas()`).

QUÉ SE ANOTA (`observar()`), con fuente, fecha y a quién apoya (+) o descarta (−):
    ✍️  una cuenta se anotó sola con ese nombre (+, firme). Si esa noche anotó también a otros, no prueba nada (0)
    👥  los dos se anotaron al mismo evento, cada uno desde su cuenta: no son el mismo (−, fuerte)
    ⚔️  los dos en la misma ronda de una llave: no son el mismo (−, para siempre)
    🎙️  su voz sola en el lado de ese nombre (+, firme)
    🔁  la llave lo hizo pasar de ronda o lo mencionó con ese nombre (+, firme)
    🚩  la bandera con que se escribe es la de otro país (esa firma deja de contar: las de broma existen)

CUÁNDO SE RESUELVE: con lo que el examen ya aprobó (`decidir_aprende.contestar()`: R37 y R38) o con `FIRMES` noches distintas con
una prueba firme de la MISMA persona y ninguna de otra (R40, `veredicto()`). Y SIEMPRE que la prueba valga PARA ESE EVENTO
(`vale_aca()`): su cuenta se anotó a ése, o se oyó su voz, o el nombre se parece al suyo. «VALLES-T» y «Aczino» los usan varios, y
que alguien firme así en noviembre no dice quién era en octubre.

📏 LA T1 VIVIDA EVENTO POR EVENTO (19/12/2026, 412 nombres que aprobó Dlx; cada uno con un modelo que no lo vio): 147 se contestan al
entrar, los 147 bien. De los 265 que entran a vigilancia, sin `vale_aca()` se resolvían 36 bien y 2 MAL; con ella y 2 noches, 25
bien y 0 mal, con 8,3 apariciones y 18,5 días de media; con 1 noche, 40 bien y 0 mal en 4,7. Quedó en 2: con 1 había dos errores
que se fueron al ajustar la bandera mirando esos mismos casos, y 40 sin error todavía admiten hasta un 7 %.

Si llega a `PREGUNTAR` apariciones sin decidirse, se le pregunta a Dlx con lo visto; hasta entonces la pregunta va con importancia
baja. Lo que no vuelve a aparecer en `CADUCA` días deja de mirarse.

⚠️ NUNCA JUNTA DOS CUENTAS: sólo dice de quién es un nombre en los eventos donde la misma prueba vale.
⚠️ ESTADO PÚBLICO: `datos/vigilancia.json` lleva nombres de rap, eventos y qué falta; ningún mensaje. Las observaciones no se
guardan: se vuelven a armar de las inscripciones y las llaves en cada corrida, así una corregida no deja una prueba vieja."""
import collections
import datetime
import io
import json
import os
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.append(_p)
import decidir as D                                      # noqa: E402
import decidir_rasgos as R                               # noqa: E402

ESTADO = os.path.join(BASE, 'datos', 'vigilancia.json')
n_ = R.n_
DIA = 86400000
#: cuántos eventos distintos con una prueba firme hacen falta (R40). Lo mide el simulacro
FIRMES = 2
PREGUNTAR = 4
CADUCA = 60
DIAS = 21
#: cuánto antes o después de anotarse cuenta como «esa noche anotó también a otros»
NOCHE = 6 * 3600000


def _obs(t, sv, n, que, quien, s, txt):
    return {'t': int(t), 'sv': sv, 'n': str(n or ''), 'que': que, 'q': quien, 's': s, 'txt': txt}


def observar(M, k, hip, hasta, banderas=None):
    """`[observación]` de todo lo que se vio del nombre `k` (normalizado) hasta `hasta` (ms), sobre las personas de `hip`. Pura con
    `M` (`decidir_rasgos.Mundo`). `banderas`: `{(ms, cuenta): país}` de las inscripciones. Una persona que no estaba en `hip` y se
    anota con ese nombre entra; una cuenta fuera de la Lista es «cuenta <id>»."""
    out, hip = [], list(hip)
    banderas = banderas or {}

    def persona(d):
        x = M.por_id.get(str(d))
        return x[0] if x and x[1] <= hasta else 'cuenta %s' % d
    ins = [x for x in M.i_k.get(k) or () if x[0] <= hasta]
    for ms, sv, d, _k in ins:
        r = persona(d)
        if r not in hip:
            hip.append(r)
        propios = M.caras(r, hasta) if not r.startswith('cuenta ') else set()
        otros = {x[3] for x in M.i_d.get(d) or () if x[1] == sv and abs(x[0] - ms) <= NOCHE and x[0] <= hasta} - {k} - propios
        cc, iso = banderas.get((ms, str(d))), M.iso.get(r)
        if otros:
            out.append(_obs(ms, sv, '', 'anotó', r, 0, 'la cuenta de %s lo anotó, y esa noche anotó también a %s: no prueba nada'
                            % (r, ', '.join(sorted(otros)[:3]))))
        else:
            out.append(_obs(ms, sv, '', 'firma', r, 1, 'la cuenta de %s se anotó sola con ese nombre' % r))
            if cc and iso and cc != iso:
                out.append(_obs(ms, sv, '', 'bandera', r, -1, 'con la bandera de otro país'))
        # 👥 otro candidato se anotó esa noche, con su nombre, desde SU cuenta
        for h in hip:
            if h == r or h.startswith('cuenta '):
                continue
            suyas = M.caras(h, hasta, k)
            if any(x[1] == sv and abs(x[0] - ms) <= NOCHE and x[0] <= hasta and x[3] in suyas
                   for dd in M.ids.get(h) or () for x in M.i_d.get(dd) or ()):
                out.append(_obs(ms, sv, '', 'a la vez', h, -2, '%s se anotó con su nombre la misma noche que otra cuenta se anotó con éste' % h))
    for h in hip:
        if h.startswith('cuenta '):
            continue
        for n in M.juntos(h, k, hasta):
            t, L = M.llaves[n]
            out.append(_obs(t, (L or {}).get('sv') or '', n, 'misma ronda', h, -3, 'los dos en la misma ronda'))
    # 🎙️ y 🔁, de cada llave donde está escrito
    for n in {n for t, n, _i in M.en_ronda.get(k) or () if t <= hasta}:
        t, L = M.llaves[n]
        memo = M.__dict__.setdefault('_vig', {})         # lo que dice una llave no cambia con la hora
        if (n, k) not in memo:
            memo[(n, k)] = {r: {x: c[x] for x in ('voz', 'llave')} for r, c in M.candidatos({'n': n, 'nombre': k}).items()
                            if c.get('voz') or c.get('llave')}
        for r, c in memo[(n, k)].items():
            if c.get('voz'):
                out.append(_obs(t, L.get('sv') or '', n, 'voz', r, 1, 'su micrófono, solo, en ese lado'))
            if c.get('llave'):
                out.append(_obs(t, L.get('sv') or '', n, 'llave', r, 1, 'la llave lo hizo pasar de ronda, o lo mencionó, con ese nombre'))
    vis, sin = set(), []
    for o in sorted(out, key=lambda o: (o['t'], o['que'], o['q'])):
        c = (o['t'] // (DIA // 4), o['sv'], o['n'], o['que'], o['q'])
        if c not in vis:
            vis.add(c)
            sin.append(o)
    return sin


def cuenta(obs):
    """`{persona: {firmes, contra, fuertes}}`: en cuántas noches distintas tuvo una prueba firme, y cuántas la descartan. La que se
    anotó sola con la bandera de otro país no cuenta como firme."""
    broma = {(o['t'], o['q']) for o in obs if o['que'] == 'bandera'}
    out = collections.defaultdict(lambda: {'firmes': set(), 'contra': 0, 'nunca': 0})
    for o in obs:
        x = out[o['q']]
        if o['s'] > 0 and (o['t'], o['q']) not in broma:
            x['firmes'].add((o['sv'], (o['t'] - 10 * 3600000) // DIA))
        elif o['s'] <= -2:
            x['contra'] += 1
            x['nunca'] += o['s'] == -3
    return {q: {'firmes': len(x['firmes']), 'contra': x['contra'], 'nunca': x['nunca']} for q, x in out.items()}


def veredicto(obs, firmes=FIRMES):
    """`(persona, por qué)` si las observaciones alcanzan (R40), o `(None, qué falta)`. Pura."""
    c = cuenta(obs)
    vivos = {q: x for q, x in c.items() if x['firmes'] and not x['contra']}
    con = [q for q, x in c.items() if x['firmes']]
    if len(con) > 1:
        return None, 'lo usan %s: hay que separarlos por la bandera o por quién se anotó' % ' y '.join(sorted(con)[:3])
    if not vivos:
        return None, 'que alguien se anote solo con ese nombre, o que se oiga su voz en su lado'
    q, x = next(iter(vivos.items()))
    if q.startswith('cuenta '):
        return None, 'esa cuenta no está en la Lista: falta que use /card'
    if x['firmes'] < firmes:
        return None, 'otra noche con la misma prueba (van %d de %d a favor de %s)' % (x['firmes'], firmes, q)
    return q, '%d noches distintas con una prueba firme de %s, y ninguna de otra persona' % (x['firmes'], q)


def vale_aca(C, r):
    """🎯 ¿La prueba vale para ESTE evento? `C`: los candidatos de ese evento (`Mundo.candidatos()`). Algo de esa noche —su cuenta se
    anotó a ése, la llave lo dice, su voz— y de nadie más; o, sin nada de esa noche, que el nombre se parezca al suyo y la bandera
    no sea de otro país. Pura."""
    c = C.get(r) or {}
    esa = lambda x: any(x.get(k) for k in ('ins_evento', 'llave', 'voz'))                      # noqa: E731
    if not c or (c.get('misma_ronda') or 0) > 0 or (c.get('servidor') or 0) < 0:
        return False
    if (c.get('bandera') or 0) < 0 and not (c.get('llave') or c.get('voz')):
        return False
    if esa(c):
        return not any(esa(x) for o, x in C.items() if o != r)
    return any(c.get(k) for k in ('letras', 'contiene', 'discord', 'discord_parecido'))


def banderas_de(filas):
    """`{(ms, cuenta): país}` de `datos/inscritos_hist.json`. Con dos banderas no se sabe: no entra."""
    return {(D._ms_de_mensaje(f[0]), str(f[2])): f[4] for f in filas or () if len(f) > 4 and len(str(f[4] or '')) == 2}


def veces(M, k, desde, hasta):
    """Cuántas noches distintas apareció ese nombre entre esas dos horas: anotado o escrito en una llave."""
    n = {(x[1], (x[0] - 10 * 3600000) // DIA) for x in M.i_k.get(k) or () if desde <= x[0] <= hasta}
    for t, num, _i in M.en_ronda.get(k) or ():
        L = M.llaves[num][1]
        ms = M.ventana(num)[0]
        ms = (ms or t) + R.H_ANTES * 3600000
        if desde <= ms <= hasta:
            n.add((L.get('sv') or '', (ms - 10 * 3600000) // DIA))
    return len(n)


def ultima(M, k, hasta):
    xs = [x[0] for x in M.i_k.get(k) or () if x[0] <= hasta]
    for _t, num, _i in M.en_ronda.get(k) or ():
        de, _ha = M.ventana(num)
        if de:
            xs.append(de + R.H_ANTES * 3600000)
    return max(xs) if xs else 0


def choques(M, banderas, ahora, dias=DIAS, real_de=None):
    """👥 `[{k, cuenta, es, de, n, veces, banderas}]`: cada cuenta que se anotó SOLA con un nombre que la llave de esa noche le cargó a
    otro (`es`), sin que la cuenta de ese otro se anotara. `de`: la persona de esa cuenta, o `''` si no está en la Lista. Pura con `M`.
    `real_de(nombre)`: de quién es un nombre hoy (la Lista y los alias)."""
    real_de = real_de or {kr: r for r, _d, _i, _t, kr, _l in M.lista}.get
    out = {}
    for n, (_t, L) in M.llaves.items():
        de, ha = M.ventana(n)
        if de is None or ha < ahora - dias * DIA:
            continue
        sv, cargados = L.get('sv') or '', {n_(f[0]) for f in L.get('tabla') or [] if f}
        noche = [x for x in M.sv_t.get(sv) or () if de <= x[0] <= ha]
        por = collections.defaultdict(set)
        for x in noche:
            por[x[2]].add(x[3])
        for ms, _s, d, k in noche:
            X = real_de(k)
            if not X or n_(X) not in cargados or len(por[d]) > 1:
                continue
            Y = (M.por_id.get(d) or ('',))[0]
            if d in M.ids.get(X, ()) or (Y and (n_(Y) == n_(X) or n_(Y) in cargados or n_(real_de(n_(Y)) or Y) == n_(X))):
                continue
            if any(i in por for i in M.ids.get(X) or ()):
                continue
            c = out.setdefault((k, d), {'k': k, 'cuenta': d, 'es': X, 'de': Y, 'n': [], 'b': set()})
            if n not in c['n']:
                c['n'].append(n)
            if banderas.get((ms, d)):
                c['b'].add(banderas[(ms, d)])
    for c in out.values():
        c['veces'] = len({(x[1], (x[0] - 10 * 3600000) // DIA) for x in M.i_d.get(c['cuenta']) or () if x[3] == c['k']})
        c['b'] = sorted(c['b'])
    return sorted(out.values(), key=lambda c: (-c['veces'], c['k']))


def _dia(ms):
    from zoneinfo import ZoneInfo
    return datetime.datetime.fromtimestamp(ms / 1000, ZoneInfo('America/New_York')).strftime('%d/%m')


ICONO = {'firma': '✍️', 'anotó': '✍️', 'bandera': '🚩', 'a la vez': '👥', 'misma ronda': '⚔️', 'voz': '🎙️', 'llave': '🔁'}


def contado(o):
    """Una observación en una línea: «✍️ 29/10 · FFA: …»."""
    # ⚠️ la que no tiene hora guardada no dice día: salía «31/12», que es el cero (29/12/2026, 21 casos)
    return '%s %s%s%s: %s' % (ICONO.get(o['que'], '•'), _dia(o['t']) + ' · ' if o['t'] else '', o['sv'], ' #' + o['n'] if o['n'] else '',
                                 o['txt'] if o['q'] in o['txt'] else '%s, %s' % (o['q'], o['txt']))


def en_la_llamada(M, n, hip, guardado):
    """🎧 «Delux estuvo en la llamada mientras se competía; Dantemx, no», o `''`. `guardado`: lo de `en_llamada.leer(sv)`. ⚠️ Se muestra y
    NO cuenta: en la llamada también hay público, y todavía no hay con qué medir cuánto acierta."""
    de, ha = M.ventana(n)
    g = (guardado or {}).get('gente') or {}
    if de is None or not g:
        return ''
    de += (R.H_ANTES - 4) * 3600000
    if not any(de <= t <= ha for e in g.values() for t in e.get('t') or ()):
        return ''                                        # de esa noche no hay foto: no estar no dice nada
    si = [h for h in hip if any(de <= t <= ha for d in M.ids.get(h) or () for t in (g.get(d) or {}).get('t') or ())]
    no = [h for h in hip if h not in si and M.ids.get(h)]
    if not si and not no:
        return ''
    return '🎧 %s' % ('; '.join(([' y '.join(si) + (' estuvieron' if len(si) > 1 else ' estuvo') + ' en la llamada esa noche'] if si else [])
                                + ([' y '.join(no) + ', no'] if si and no else [' y '.join(no) + ': no se vio en la llamada esa noche'] if no else [])))


def fijas(M, fijos, filas, antes, ahora):
    """📌 `{id: ficha}` de lo que se dejó en vigilancia A MANO (`datos/vigilar.json`): una duda de un evento ya cargado, que no está en ✅
    Decidir. No caduca, no se contesta sola y no toca nada: se ve con su pregunta y con lo que se haya visto del nombre DESPUÉS de ese
    evento. Se saca borrándola del archivo."""
    ya, bs, out = (antes or {}).get('casos') or {}, banderas_de(filas), {}
    for x in fijos or ():
        i, k = 'fijo:%s:%s' % (x['n'], n_(x['nombre'])), n_(x['nombre'])
        desde = (ya.get(i) or {}).get('desde') or ahora
        corte = (M.ventana(x['n'])[1] if str(x['n']) in M.llaves else None) or desde
        obs = [o for o in observar(M, k, x.get('hip') or (), ahora, bs) if o['t'] > corte]
        out[i] = {'id': i, 'nombre': x['nombre'], 'desde': desde, 'veces': veces(M, k, corte, ahora), 'estado': 'pregunta', 'hip': x.get('hip') or [],
                  'que': x['que'], 'falta': x['falta'], 'visto': list(x.get('visto') or ()) + [_sin_cuentas(contado(o)) for o in obs[-3:]][::-1]}
    return out


def vigilar(casos, M, filas, antes, ahora, al_choque=True, real_de=None, llamada=None, fijos=()):
    """`(estado, {id: ficha}, {id: (persona, por qué)})`. `casos`: `[{id, nombre, n, hip}]`, lo que quedó sin contestar; `antes`: el estado
    de la corrida anterior. La ficha es lo que se ve: la pregunta, lo visto, qué falta. Pura con `M`."""
    ya = (antes or {}).get('casos') or {}
    bs, est, fichas, resueltos = banderas_de(filas), {}, {}, {}
    for c in casos:
        k = n_(c['nombre'])
        if len(k) < 2:
            continue
        v = ya.get(c['id']) or {}
        ult = ultima(M, k, ahora)
        de = M.ventana(c['n'])[0]
        desde = v.get('desde') or ahora
        # ⚠️ las apariciones se cuentan desde el evento por el que se preguntó, no desde que se lo empezó a mirar
        n = veces(M, k, (de or desde), ahora)
        if ult and ahora - ult > CADUCA * DIA:
            est[c['id']] = {'nombre': c['nombre'], 'desde': desde, 'estado': 'caduco'}
            continue
        obs = observar(M, k, c.get('hip') or (), ahora, bs)
        r, por = veredicto(obs)
        if r:
            resueltos[c['id']] = (r, por)
        hip = list(dict.fromkeys(list(c.get('hip') or ()) + ['otra cuenta' if o['q'].startswith('cuenta ') else o['q'] for o in obs if o['s'] > 0]))[:4]
        falta = _sin_cuentas(por) if not r else 'que la misma prueba valga para ese evento: %s no se anotó a ése ni se llama parecido' % r
        estado = 'pregunta' if n >= PREGUNTAR else 'mira'
        est[c['id']] = {'nombre': c['nombre'], 'desde': desde, 'veces': n, 'estado': estado, 'hip': hip, 'falta': falta}
        q = ['una cuenta fuera de la Lista' if h == 'otra cuenta' else h for h in hip]
        fichas[c['id']] = {'id': c['id'], 'nombre': c['nombre'], 'desde': desde, 'veces': n, 'estado': estado, 'falta': falta,
                           'que': ('¿«%s» es %s?' % (c['nombre'], ' o '.join(dict.fromkeys(q)))) if q else '¿Quién es «%s»?' % c['nombre'],
                           'visto': [_sin_cuentas(contado(o)) for o in obs[-6:]][::-1]}
        voz = en_la_llamada(M, c['n'], [h for h in hip if h != 'otra cuenta'], llamada((M.llaves[str(c['n'])][1] or {}).get('sv') or '')) if llamada else ''
        if voz:
            fichas[c['id']]['visto'].insert(0, voz)
    if al_choque:
        for c in choques(M, bs, ahora, real_de=real_de):
            i = 'cq:%s:%s' % (c['k'][:30], c['cuenta'])
            de = c['de'] or 'una cuenta fuera de la Lista'
            v = ya.get(i) or {}
            contra = M.juntos(c['de'], c['k'], ahora) if c['de'] else ()
            iso_x, iso_y = M.iso.get(c['es']), M.iso.get(c['de']) if c['de'] else None
            b = c['b'][0] if len(c['b']) == 1 else ''
            falta = ('decidir si es la misma persona: se anota siempre desde otra cuenta que la de %s' % c['es'])
            if b and iso_y and b == iso_y and b != iso_x:
                falta = 'tu sí: la bandera es la de %s y no la de %s, como pasó con «dante»' % (c['de'], c['es'])
            estado = 'pregunta' if c['veces'] >= PREGUNTAR else 'mira'
            est[i] = {'nombre': c['k'], 'desde': v.get('desde') or ahora, 'veces': c['veces'], 'estado': estado, 'hip': [c['es'], c['de'] or 'otra cuenta'],
                      'falta': falta, 'n': c['n'][-8:]}
            fichas[i] = {'id': i, 'nombre': c['k'], 'desde': est[i]['desde'], 'veces': c['veces'], 'estado': estado, 'falta': falta,
                         'que': '¿«%s» es %s, o es %s?' % (c['k'], c['es'], de),
                         'visto': ['✍️ %s se anotó sola con ese nombre %d noche(s); la cuenta de %s no se anotó, y cobró %s: %s'
                                   % (('la cuenta de ' + c['de']) if c['de'] else 'una cuenta fuera de la Lista', c['veces'], c['es'], c['es'],
                                      ', '.join('#' + x for x in c['n'][-8:]))]
                         + (['⚔️ %s y «%s» estuvieron en la misma ronda (#%s)' % (c['de'], c['k'], sorted(contra)[0])] if contra else [])}
    for i, f in fijas(M, fijos, filas, antes, ahora).items():
        fichas[i], est[i] = f, {k: f[k] for k in ('nombre', 'desde', 'veces', 'estado', 'hip', 'falta')}
    return {'casos': est}, fichas, resueltos


def _sin_cuentas(t):
    import re
    return re.sub(r'(?:la cuenta de )?cuenta \d{15,21}', 'una cuenta fuera de la Lista', t)


def pista(f):
    """La línea que va arriba de las pistas de su pregunta en ✅ Decidir."""
    if not f:
        return ''
    return '👁️ %s: apareció %d vez(es) desde ese evento. Falta: %s%s' % (
        'Lo vengo mirando y no alcanzó, contesta tú' if f['estado'] == 'pregunta' else 'En vigilancia', f['veces'], f['falta'][:150],
        '\n' + '\n'.join(x[:130] for x in f['visto'][:2]) if f['visto'] else '')


# ── el self-check ────────────────────────────────────────────────────────
def _self_check():
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('  %s  %s' % ('✅' if c else '🔴', q))
    print('\n══ 👁️ LOS NOMBRES EN VIGILANCIA ══\n')
    t0 = 1793300000000
    sf = lambda ms: str((int(ms) - 1420070400000) << 22)                                      # noqa: E731
    lista = [('Delux', '11', 'ar', 0), ('Dantemx', '22', 'mx', 0), ('Mito', '33', 'ar', 0)]
    link = lambda ms: ['https://discord.com/channels/1/2/' + sf(ms)]                          # noqa: E731
    L = lambda ms, *b: {'sv': 'FFA', 'fecha': '', 'links': link(ms), 'rondas': [{'r': 'Octavos', 'b': [[list(x), '', ''] for x in b]}],  # noqa: E731
                        'tabla': [[n, 'Octavos', 1] for x in b for n in x]}

    def mundo(insc, llaves):
        return R.Mundo(lista, insc, {n: (t, x) for n, (t, x) in llaves.items()}, {}, {}, {}, {'11': {'FFA'}, '22': {'FFA'}, '33': {'FFA'}})
    i1, i2 = (t0 - 3600000, 'FFA', '11', 'dante'), (t0 + 5 * DIA - 3600000, 'FFA', '11', 'dante')
    ll = {'1': (t0, L(t0, ['dante', 'mito'])), '2': (t0 + 5 * DIA, L(t0 + 5 * DIA, ['dante', 'mito']))}
    M = mundo([i1], {'1': ll['1']})
    o = observar(M, 'dante', ['Delux', 'Dantemx'], t0 + DIA)
    ok([(x['que'], x['q'], x['s']) for x in o] == [('firma', 'Delux', 1)] and veredicto(o)[0] is None, 'una noche firmada no alcanza: queda en vigilancia')
    M = mundo([i1, i2], ll)
    o = observar(M, 'dante', ['Delux'], t0 + 9 * DIA)
    ok(veredicto(o)[0] == 'Delux' and vale_aca(M.candidatos({'n': '1', 'nombre': 'dante🇦🇷'}), 'Delux'), 'dos noches firmadas por la misma cuenta, y se anotó a ese evento: es Delux')
    M = mundo([i1, i2, (t0 - 3000000, 'FFA', '11', 'fulano'), (i2[0] + 1000, 'FFA', '11', 'zutano')], ll)
    o = observar(M, 'dante', ['Delux'], t0 + 9 * DIA)
    ok(veredicto(o)[0] is None and all(x['s'] == 0 for x in o), 'si esa noche anotó también a otros, no prueba nada')
    M = mundo([i1, i2, (t0 - 1000, 'FFA', '22', 'dantemx'), (i2[0], 'FFA', '22', 'dante')], ll)
    o = observar(M, 'dante', ['Delux', 'Dantemx'], t0 + 9 * DIA)
    ok(any(x['que'] == 'a la vez' and x['q'] == 'Dantemx' for x in o) and veredicto(o)[0] is None and 'Delux' in veredicto(o)[1],
       'los dos anotados la misma noche no son el mismo; y un nombre que firman dos se pregunta')
    M = mundo([i1, i2], {'1': ll['1'], '2': (t0 + 5 * DIA, L(t0 + 5 * DIA, ['dante', 'mito'], ['delux', 'x']))})
    ok(veredicto(observar(M, 'dante', ['Delux'], t0 + 9 * DIA))[0] is None, 'en la misma ronda que él: no es él, aunque firme')
    M = mundo([i1, i2], ll)
    ok(veredicto(observar(M, 'dante', ['Delux'], t0 + 9 * DIA, {(i1[0], '11'): 'mx', (i2[0], '11'): 'ar'}))[0] is None,
       'una firma con la bandera de otro país no cuenta')
    C = {'A': {'ins_veces': 1}, 'B': {'letras': .9, 'bandera': -1}, 'C': {'discord': 1}, 'D': {'ins_evento': 1}, 'E': {'voz': 1}}
    ok(not vale_aca(C, 'A') and not vale_aca(C, 'B') and vale_aca(C, 'C') and not vale_aca(C, 'D') and vale_aca({'D': {'ins_evento': 1}}, 'D'),
       'que se anote así OTRO día no dice quién era en éste («VALLES-T»); con dos con prueba de esa noche, ninguno')
    e, f, r = vigilar([{'id': 'p1', 'nombre': 'dante🇦🇷', 'n': '1', 'hip': ['Delux', 'Dantemx']}], mundo([i1], {'1': ll['1']}), [], {}, t0 + DIA, al_choque=False)
    ok(e['casos']['p1']['estado'] == 'mira' and 'Delux o Dantemx' in f['p1']['que'] and 'van 1 de 2' in f['p1']['falta'] and not r and pista(f['p1']).startswith('👁️ En vigilancia'),
       'la ficha dice la pregunta, lo visto y qué falta')
    e2, f2, _r = vigilar([{'id': 'p1', 'nombre': 'dante🇦🇷', 'n': '1', 'hip': []}], mundo([i1], {'1': ll['1']}), [], e, t0 + 90 * DIA, al_choque=False)
    ok(e2['casos']['p1']['estado'] == 'caduco' and not f2, 'lo que no reaparece en 60 días deja de mirarse')
    Lc = dict(ll['1'][1], tabla=[['Dantemx', 'Octavos', 1], ['Mito', 'Octavos', 1]])
    M = mundo([i1], {'1': (t0, Lc)})
    q = choques(M, {(i1[0], '11'): 'ar'}, t0 + DIA, real_de={'dante': 'Dantemx'}.get)
    ok([(c['k'], c['es'], c['de'], c['n'], c['b']) for c in q] == [('dante', 'Dantemx', 'Delux', ['1'], ['ar'])]
       and not choques(mundo([i1, (t0, 'FFA', '22', 'dantemx')], {'1': (t0, Lc)}), {}, t0 + DIA, real_de={'dante': 'Dantemx'}.get),
       'el caso de «dante»: lo firmó Delux y lo cobró Dantemx; si Dantemx también se anotó, no hay choque')
    _e, f3, _r = vigilar([], M, [[sf(i1[0]), 'FFA', '11', 'dante', 'ar']], {}, t0 + DIA, real_de={'dante': 'Dantemx'}.get)
    ok(len(f3) == 1 and 'tu sí: la bandera es la de Delux' in next(iter(f3.values()))['falta'], '…y la ficha dice que la bandera es la de Delux')
    g = {'gente': {'11': {'t': [t0 - 600000]}, '33': {'t': [t0]}}}
    ok(en_la_llamada(M, '1', ['Delux', 'Dantemx'], g) == '🎧 Delux estuvo en la llamada esa noche; Dantemx, no'
       and en_la_llamada(M, '1', ['Delux'], {'gente': {'33': {'t': [t0 + 9 * DIA]}}}) == '', 'quién estuvo en la llamada se muestra; sin foto de esa noche, nada')
    e4, f4, r4 = vigilar([], mundo([i1, i2], ll), [], {}, t0 + 90 * DIA, al_choque=False,
                         fijos=[{'n': '1', 'nombre': 'dante', 'hip': ['Dantemx'], 'que': '¿q?', 'falta': 'f', 'visto': ['nota']}])
    x4 = f4.get('fijo:1:dante') or {}
    ok(x4.get('que') == '¿q?' and x4['visto'][0] == 'nota' and len(x4['visto']) == 2 and not r4 and e4['casos']['fijo:1:dante']['estado'] == 'pregunta',
       'lo que se dejó a mano sigue con su pregunta, suma lo que se vio después, no caduca y no se contesta solo')
    ok('123456789012345678' not in _sin_cuentas('la cuenta de cuenta 123456789012345678 se anotó'), 'a la vista, ninguna cuenta con su número')
    print()
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    import decidir_aprende as AP
    import decidir_ia as DI
    ps = DI.cola()[0]
    AP.corrida(ps, lambda p, r: '')
    return 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    raise SystemExit(main() or 0)
