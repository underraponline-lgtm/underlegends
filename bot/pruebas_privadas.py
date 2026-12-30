# -*- coding: utf-8 -*-
"""🗄️ LAS PRUEBAS QUE SE PERDÍAN, guardadas EN PRIVADO, un archivo por día.

    python bot/pruebas_privadas.py --auto       el self-check (sin red)
    python bot/pruebas_privadas.py              qué guardaría hoy (no escribe)
    python bot/pruebas_privadas.py --aplicar    lo guarda (lo corre el ciclo, paso 2d)
    python bot/pruebas_privadas.py --cuanto     cuántos días hay y cuánto pesan
    python bot/pruebas_privadas.py --horas      cuántas horas de llamada suma la temporada (cuántas, nunca de quién)

🔑 Dlx, 19/12/2026 («sí»): para saber quién es un nombre hace falta lo que Discord no guarda. Hasta hoy se perdía:
    apodos   cuándo alguien cambió su apodo o su nombre, en qué servidor, y cuál tenía antes
    llaves   el texto de cada llave y cada edición (de 512 llaves de la T1, 36 ya no existen: la #599 no se puede volver a leer)
    voz      quién estuvo en la llamada de un evento y a qué hora (vencía a los 14 días). De acá salen las horas de cada uno en la
             temporada: `horas()` (Dlx, 30/12/2026, a si se guardan para la T2: «Sí»)
    mic      quién abrió el micrófono en qué batalla (también 14 días)

LO MÍNIMO: sólo los servidores socios, sólo las cuentas de la Lista o que se anotaron alguna vez, sólo llaves. ⛔ Ni mensajes de
chat, ni audio, ni transcripciones.

🔒 DÓNDE. En R2, con una clave que sólo calcula quien tiene el token del bot (`prefijo()`, 128 bits; la misma idea que
`grabados.clave_indice()`): el bucket de las cartas se puede abrir por su link, así que una fecha sola sería adivinable. Nunca en
`datos/`, que es público, y el log dice cuántos, nunca quién. ⚠️ Si se cambia el token, cambia la clave: antes hay que mudarlo.

HASTA CUÁNDO. Lo que dura la temporada (`comun/temporada.py`): al empezar otra, lo de la anterior se borra (`limpiar()`).
Y `bot/olvidar.py` y `bot/bajas.py` borran a quien pide salir de todos los días guardados (`borrar_persona()`).

CUÁNTO CUESTA. Tres lecturas y, si algo cambió, una o dos escrituras por corrida, en un solo archivo por día: 0 escrituras de KV.
Al empezar el día se repasan los de atrás (`dias_a_repasar()`)."""
import datetime
import gzip
import hashlib
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for _p in (os.path.join(BASE, 'bot'), os.path.join(BASE, 'sheet'), BASE):
    if _p not in sys.path:
        sys.path.append(_p)

APODOS = os.path.join(BASE, '.cache', 'apodos_discord.json')
#: lo que `escuchar.barrer()` leyó en esta corrida: `[{id, sv, c, e, x}]`. Vive sólo en el runner
LLAVES = os.path.join(BASE, '.cache', 'llaves_leidas.json')
LARGO = 6000


def prefijo(token=None, temporada=None):
    """`pruebas/<temporada>-<32 hex>/`, o `''` sin token: nunca se escribe en un lugar adivinable."""
    if token is None:
        import fotos as F
        token = F.env('DISCORD_TOKEN', obligatorio=False) or ''
    if not token:
        return ''
    if temporada is None:
        from comun import temporada as T
        temporada = T.ACTUAL
    return 'pruebas/%s-%s/' % (temporada, hashlib.sha256(('lg-pruebas:%s:%s' % (temporada, token)).encode('utf-8')).hexdigest()[:32])


def dejar_llaves(hallazgos, ruta=None):
    """Lo que leyó `escuchar.barrer()`, para el paso 2d de esta misma corrida. Nunca frena al lector."""
    ruta = ruta or LLAVES
    try:
        ya = _json(ruta) or {}
        for h in hallazgos or ():
            x = h.get('crudo') or h.get('texto') or ''
            if h.get('msg_id') and x:
                ya[str(h['msg_id'])] = {'sv': h.get('servidor') or '', 'c': h.get('cuando') or '', 'e': h.get('editado') or '', 'x': x[:LARGO]}
        os.makedirs(os.path.dirname(ruta), exist_ok=True)
        with io.open(ruta, 'w', encoding='utf-8') as f:
            json.dump(ya, f, ensure_ascii=False)
    except Exception:                                    # noqa: BLE001 — es una copia: la llave ya se leyó
        pass


# ── lo puro ──────────────────────────────────────────────────────────────
def foto_de_apodos(cache, importan, socios):
    """`{cuenta: {'': [nombres de la cuenta], SV: apodo}}` de las cuentas que importan. `cache`: `.cache/apodos_discord.json`."""
    out = {}
    en, noms, sv = cache.get('en') or {}, cache.get('nombres') or {}, cache.get('servidores') or {}
    for d in importan:
        if d not in noms and d not in en:
            continue
        # `en` trae LISTAS (el apodo ahí primero, después su nombre visible y su usuario): se guarda el apodo. La prueba
        # de abajo usaba un texto y por eso no lo vio: el paso se caía cada hora sin guardar nada (22/12/2026)
        x = {s: n if isinstance(n, str) else n[0] for s, n in (en.get(d) or {}).items() if s in socios and n}
        propios = sorted(set(noms.get(d) or ()) - set(x.values()))
        out[d] = dict(x, **{'': propios[:4], '+': sorted(s for s in sv.get(d) or () if s in socios)})
    return out


def cambios_de_apodo(antes, hoy, t):
    """`[[t, cuenta, servidor ('' = la cuenta), antes, ahora]]`. La primera foto no es un cambio. `+` es en qué servidores está."""
    out = []
    for d, x in hoy.items():
        v = antes.get(d)
        if v is None:
            if antes:
                out.append([t, d, 'nueva', None, x])
            continue
        for s in sorted(set(v) | set(x)):
            a, b = v.get(s), x.get(s)
            if a != b:
                out.append([t, d, s, a, b])
    return out


def sumar(dia, t, cambios=(), llaves=None, voz=None, mic=None, vistas=None):
    """El archivo del día con lo nuevo. Devuelve `(día, llaves vistas, si cambió)`. `vistas`: `{mensaje: huella}` de la última versión
    de cada llave, así una que no se tocó no se guarda otra vez."""
    dia = json.loads(json.dumps(dia or {}))
    antes = json.dumps(dia, sort_keys=True)
    vistas = dict(vistas or {})
    if cambios:
        dia.setdefault('apodos', []).extend(cambios)
    for m, x in (llaves or {}).items():
        h = hashlib.sha256(x['x'].encode('utf-8')).hexdigest()[:12]
        if vistas.get(m) != h:
            vistas[m] = h
            dia.setdefault('llaves', {}).setdefault(m, {'sv': x['sv'], 'c': x['c'], 'v': []})['v'].append([x.get('e') or t, x['x']])
    for sv, gente in (voz or {}).items():
        G = dia.setdefault('voz', {}).setdefault(sv, {})
        for d, ts in gente.items():
            G[d] = sorted(set(G.get(d) or ()) | set(ts))
    for f in mic or ():
        f = list(f)
        if f not in dia.setdefault('mic', []):
            dia['mic'].append(f)
    if not dia.get('mic', True):
        dia.pop('mic')
    return dia, vistas, json.dumps(dia, sort_keys=True) != antes


def voz_del_dia(guardado, desde, hasta):
    """`{cuenta: [minutos]}` de lo de `en_llamada.leer()`: a qué hora se la vio, en minutos desde `desde` (ms)."""
    out = {}
    for d, e in ((guardado or {}).get('gente') or {}).items():
        ts = sorted({int((t - desde) // 60000) for t in e.get('t') or () if desde <= t < hasta})
        if ts:
            out[d] = ts
    return out


def dias_a_repasar(hoy, nuevo, desde='', atras=13):
    """Los días anteriores a los que les puede faltar llamada, del más nuevo al más viejo: ayer siempre y, si el de hoy recién empieza
    (`nuevo`), los `atras` que KV todavía guarda. Nunca uno de antes de la temporada (`desde`). Pura.

    🔴 POR QUÉ (medido el 30/12/2026): cada corrida guardaba sólo HOY, así que lo que va de la última corrida a la medianoche no lo
    guardaba nadie, y a esa hora es cuando más se compite: el 26/12 faltaban 901 minutos de 9.594."""
    d = datetime.date.fromisoformat(hoy)
    out = [(d - datetime.timedelta(days=i)).isoformat() for i in range(1, (atras if nuevo else 1) + 1)]
    return [x for x in out if x >= desde]


def sumar_minutos(dias, desde='', hasta=''):
    """`{cuenta: minutos}` de `[(día, archivo)]`, entre esos dos días inclusive. Un minuto cuenta una vez, aunque dos servidores la
    hayan visto. ⚠️ Es estar en la llamada de un evento: quien sólo escuchó también suma. Pura."""
    out = {}
    for n, d in dias:
        if (desde and n < desde) or (hasta and n > hasta):
            continue
        hoy = {}
        for g in ((d or {}).get('voz') or {}).values():
            for c, ts in g.items():
                hoy.setdefault(str(c), set()).update(ts)
        for c, ts in hoy.items():
            out[c] = out.get(c, 0) + len(ts)
    return out


def sin_persona(dia, did, nombres=()):
    """El archivo de un día sin esa cuenta: sus apodos, su voz, su micrófono, y su mención y sus nombres en las llaves. Pura."""
    did = str(did)
    d = json.loads(json.dumps(dia))
    d['apodos'] = [c for c in d.get('apodos') or [] if str(c[1]) != did]
    for g in (d.get('voz') or {}).values():
        g.pop(did, None)
    d['mic'] = [f for f in d.get('mic') or [] if did not in [str(x) for x in f]]
    pat = [re.escape('<@%s>' % did), re.escape('<@!%s>' % did), re.escape(did)]
    pat += [r'(?<!\w)%s(?!\w)' % re.escape(n) for n in sorted({str(n) for n in nombres if len(str(n).strip()) >= 3}, key=len, reverse=True)]
    rx = re.compile('|'.join(pat), re.I)
    for x in (d.get('llaves') or {}).values():
        x['v'] = [[t, rx.sub('·', s)] for t, s in x.get('v') or []]
    return {k: v for k, v in d.items() if v}


# ── R2 ───────────────────────────────────────────────────────────────────
def _json(ruta):
    try:
        with io.open(ruta, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


class Guarda:
    def __init__(self):
        import fotos as F
        import olvidar as O
        self.O, self.F, self.pre, self.s = O, F, prefijo(), O.sesion()
        self.lee = self.escribe = self.pesa = 0

    def leer(self, n):
        self.lee += 1
        r = self.s.get('%s/objects/%s%s' % (self.F.API_R2, self.pre, n), timeout=60)
        if r.status_code == 404:
            return {}
        if r.status_code != 200:                         # ⚠️ sin saber qué había, no se escribe encima
            raise RuntimeError('R2 contestó %d' % r.status_code)
        return json.loads(gzip.decompress(r.content).decode('utf-8'))

    def poner(self, n, d):
        x = gzip.compress(json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8'), mtime=0)
        self.escribe += 1
        self.pesa += len(x)
        r = self.s.put('%s/objects/%s%s' % (self.F.API_R2, self.pre, n), data=x, timeout=60,
                       headers={'Content-Type': 'application/gzip', 'Cache-Control': 'private, no-store'})
        if not r.ok:
            raise RuntimeError('R2 contestó %d' % r.status_code)

    def dias(self):
        self.lee += 1
        return sorted(k for k in self.O.listar(self.s, self.pre))


def importan():
    """Las cuentas de la Lista o que se anotaron alguna vez, menos las que pidieron salir."""
    ids = {str(p.get('discord_id')) for p in _json(os.path.join(BASE, 'datos', 'padron.json')) or [] if p.get('discord_id')}
    ids |= {str(f[2]) for f in (_json(os.path.join(BASE, 'datos', 'inscritos_hist.json')) or {}).get('filas') or [] if len(f) > 2}
    import olvidar as O
    return {d for d in ids if d.isdigit()} - {str(x) for x in O.olvidados()}


def limpiar(g):
    """🧹 Lo de una temporada que ya terminó se borra."""
    viejos = [k for k in g.O.listar(g.s, 'pruebas/') if not k.startswith(g.pre)]
    if viejos:
        g.O.borrar_r2(g.s, viejos)
    return len(viejos)


def correr(aplicar=False):
    from zoneinfo import ZoneInfo
    sys.path.append(os.path.join(BASE, 'herramientas'))
    import socios as SV
    pre = prefijo()
    if not pre:
        print('   🗄️ sin el token del bot no se guarda nada')
        return 0
    et = ZoneInfo('America/New_York')
    ahora = datetime.datetime.now(et)
    g, n = Guarda(), ahora.strftime('%Y-%m-%d') + '.json.gz'
    ini = ahora.replace(hour=0, minute=0, second=0, microsecond=0)
    desde = int(ini.timestamp() * 1000)
    t = int(ahora.timestamp() * 1000)
    socios = {sv for sv, _g in SV.guilds()}
    estado = g.leer('estado.json.gz')
    dia = g.leer(n)
    cache = _json(APODOS)
    hoy = foto_de_apodos(cache, importan(), socios) if cache and cache.get('en') else None
    # ⚠️ una foto a medias no es que todos cambiaron: si falta más de un tercio de la gente, se espera a la próxima
    if hoy is not None and estado.get('apodos') and len(hoy) < .67 * len(estado['apodos']):
        hoy = None
    cambios = cambios_de_apodo(estado.get('apodos') or {}, hoy, t) if hoy is not None else []
    import en_llamada as EN
    import olvidar as O
    # 🚪 KV todavía tiene los minutos de quien pidió salir (vencen a los 14 días): sin esto volverían a entrar acá
    fuera = {str(x) for x in O.olvidados()}

    def voz_de(a, b):
        out = {}
        for sv in sorted(socios):
            x = {d: ts for d, ts in voz_del_dia(EN.leer(sv), a, b).items() if d not in fuera}
            if x:
                out[sv] = x
        return out
    voz = voz_de(desde, int((ini + datetime.timedelta(days=1)).timestamp() * 1000))
    mic = []
    try:
        import decidir as D
        mic = [f for f in D._mic() if len(f) >= 6 and str(f[0]) in socios and float(f[5] or 0) >= desde]
    except Exception:                                    # noqa: BLE001
        pass
    nuevo, vistas, cambio = sumar(dia, t, cambios, _json(LLAVES), voz, mic, estado.get('llaves'))
    est = dict(estado, llaves=vistas, apodos=hoy if hoy is not None else estado.get('apodos') or {})
    print('   🗄️ hoy: %d cambio(s) de apodo · %d llave(s) con %d versión(es) · %d en la llamada · %d de micrófono'
          % (len(nuevo.get('apodos') or []), len(nuevo.get('llaves') or {}), sum(len(x['v']) for x in (nuevo.get('llaves') or {}).values()),
             sum(len(x) for x in (nuevo.get('voz') or {}).values()), len(nuevo.get('mic') or [])))
    if aplicar:
        # ⚠️ primero el día y después el estado: al revés, si falla el día, el cambio no se vuelve a ver
        if cambio:
            g.poner(n, nuevo)
        if est != estado:
            g.poner('estado.json.gz', est)
        if not dia:
            limpiar(g)
    # 🕛 y lo que se compitió entre la última corrida de cada día y la medianoche
    from comun import temporada as T
    suma = 0
    # sólo desde el primer día guardado: repasar completa un día, no trae los de antes de que existiera este archivo
    hay = [k.rsplit('/', 1)[-1][:10] for k in g.dias() if not k.endswith('estado.json.gz')] or [n[:10]]
    for d in dias_a_repasar(n[:10], not dia, max(min(hay), (T.FECHAS.get(T.ACTUAL) or ('',))[0])):
        a = datetime.datetime.fromisoformat(d).replace(tzinfo=et)
        v = voz_de(int(a.timestamp() * 1000), int((a + datetime.timedelta(days=1)).timestamp() * 1000))
        if not v:
            continue
        viejo = g.leer(d + '.json.gz')
        otro, _v, falta = sumar(viejo, t, voz=v)
        if falta:
            suma += sum(sumar_minutos([(d, otro)]).values()) - sum(sumar_minutos([(d, viejo)]).values())
            if aplicar:
                g.poner(d + '.json.gz', otro)
    if suma:
        print('   🗄️ y %d minuto(s) de llamada que faltaban de días anteriores' % suma)
    print('   🗄️ %d lectura(s) y %d escritura(s) de R2, %.0f KB' % (g.lee, g.escribe, g.pesa / 1024))
    return 0


def leer_todo():
    """`[(día, archivo)]` de la temporada, para la lista de vigilancia y los que deciden. `[]` si no se puede."""
    try:
        g = Guarda()
        if not g.pre:
            return []
        return [(k.rsplit('/', 1)[-1][:10], g.leer(k[len(g.pre):])) for k in g.dias() if not k.endswith('estado.json.gz')]
    except Exception:                                    # noqa: BLE001
        return []


def horas():
    """`{cuenta: minutos}` en la llamada de los eventos de esta temporada. ⚠️ Hay que leerlo ANTES de cambiar `ACTUAL`: al empezar
    la que sigue, `limpiar()` borra los días de ésta. ⚠️ Si R2 falla, revienta: un total a medias parecería uno bueno."""
    from comun import temporada as T
    g = Guarda()
    if not g.pre:
        raise RuntimeError('sin el token del bot no se puede leer')
    dias = [(k.rsplit('/', 1)[-1][:10], g.leer(k[len(g.pre):])) for k in g.dias() if not k.endswith('estado.json.gz')]
    return sumar_minutos(dias, *(T.FECHAS.get(T.ACTUAL) or ('', '')))


def borrar_persona(did, nombres=()):
    """🚪 Lo llaman `bot/olvidar.py` y `bot/bajas.py`. Reescribe cada día sin esa persona. Devuelve cuántos archivos cambió."""
    g = Guarda()
    if not g.pre:
        return 0
    n = 0
    for k in g.dias():
        c = k[len(g.pre):]
        d = g.leer(c)
        if c == 'estado.json.gz':
            nuevo = dict(d, apodos={a: b for a, b in (d.get('apodos') or {}).items() if a != str(did)})
        else:
            nuevo = sin_persona(d, did, nombres)
        if nuevo != d:
            g.poner(c, nuevo)
            n += 1
    return n


def _self_check():
    mal = 0

    def ok(c, q):
        nonlocal mal
        mal += not c
        print('  %s  %s' % ('✅' if c else '🔴', q))
    print('\n══ 🗄️ LAS PRUEBAS GUARDADAS EN PRIVADO ══\n')
    a, b = prefijo('tok', 't1'), prefijo('tok', 't2')
    ok(re.fullmatch(r'pruebas/t1-[0-9a-f]{32}/', a) and a != b and prefijo('otro', 't1') != a and prefijo('', 't1') == '',
       'la clave no se adivina, cambia con la temporada y sin token no hay')
    ca = {'en': {'1': {'FFA': ['Delux', 'dante'], 'XX': ['privado']}, '9': {'FFA': ['nadie']}}, 'nombres': {'1': ['dante', 'Delux'], '9': ['x']},
          'servidores': {'1': ['FFA', 'XX'], '9': ['FFA']}}
    f1 = foto_de_apodos(ca, {'1', '2'}, {'FFA', 'DRA'})
    ok(f1 == {'1': {'FFA': 'Delux', '': ['dante'], '+': ['FFA']}}, 'sólo las cuentas que importan y sólo los servidores socios')
    f2 = {'1': {'FFA': 'Dante', '': ['dante'], '+': ['FFA']}}
    ok(cambios_de_apodo(f1, f2, 5) == [[5, '1', 'FFA', 'Delux', 'Dante']] and cambios_de_apodo({}, f1, 5) == [] and cambios_de_apodo(f1, f1, 5) == [],
       'un cambio de apodo, con el de antes y el de ahora; la primera foto no es un cambio')
    L1 = {'7': {'sv': 'FFA', 'c': 'c', 'e': '', 'x': 'dante🇦🇷 vs mito <@1>'}}
    d1, v1, c1 = sumar({}, 10, [[5, '1', 'FFA', 'Delux', 'Dante']], L1, {'FFA': {'1': [3, 4]}}, [['FFA', 'dante', '1', '7', 'x', 12]])
    d2, v2, c2 = sumar(d1, 11, [], L1, {'FFA': {'1': [4]}}, [['FFA', 'dante', '1', '7', 'x', 12]], v1)
    d3, v3, c3 = sumar(d2, 12, [], {'7': dict(L1['7'], e='e2', x='dante🇦🇷 vs **mito** <@1>')}, None, None, v2)
    ok(c1 and not c2 and c3 and [x[0] for x in d3['llaves']['7']['v']] == [10, 'e2'] and d2 == d1,
       'la llave se guarda una vez por edición, y lo que no cambió no se escribe otra vez')
    s = sin_persona(d3, '1', ['dante'])
    ok('1' not in json.dumps(s.get('voz') or {}) and not s.get('apodos') and not s.get('mic') and 'dante' not in json.dumps(s, ensure_ascii=False)
       and '<@1>' not in json.dumps(s) and 'mito' in json.dumps(s), 'quien pide salir se va de todo: apodos, voz, micrófono y su nombre en las llaves')
    ok(voz_del_dia({'gente': {'1': {'t': [0, 60000, 61000, 10 ** 12]}, '2': {'t': [10 ** 12]}}}, 0, 86400000) == {'1': [0, 1]},
       'de la llamada, sólo a qué minuto se lo vio ese día')
    ok(dias_a_repasar('2027-03-02', False) == ['2027-03-01'] and len(dias_a_repasar('2027-03-02', True)) == 13
       and dias_a_repasar('2027-02-02', True, '2027-02-01') == ['2027-02-01'] and dias_a_repasar('2027-02-01', True, '2027-02-01') == [],
       'se repasa ayer; al empezar el día, los 13 que KV guarda; nunca uno de antes de la temporada')
    noche = {'gente': {'1': {'t': [(1438 + i) * 60000 for i in range(4)]}}}
    a1, _v, c4 = sumar({'voz': {'FFA': {'1': [1437]}}}, 1, voz={'FFA': voz_del_dia(noche, 0, 86400000)})
    ok(c4 and a1['voz']['FFA']['1'] == [1437, 1438, 1439] and not sumar(a1, 2, voz={'FFA': voz_del_dia(noche, 0, 86400000)})[2],
       'lo de antes de la medianoche se suma al día que era, y repasarlo otra vez no cambia nada')
    H = [('2027-02-01', {'voz': {'FFA': {'1': [1, 2], '2': [5]}, 'DRA': {'1': [2, 3]}}}), ('2027-02-02', {'voz': {'FFA': {'1': [1]}}}),
         ('2027-01-31', {'voz': {'FFA': {'1': [9]}}}), ('2027-02-03', {})]
    ok(sumar_minutos(H, '2027-02-01', '2027-02-02') == {'1': 4, '2': 1} and sumar_minutos([]) == {},
       'las horas: un minuto visto en dos servidores cuenta una vez, y sólo los días de la temporada')
    print()
    return 1 if mal else 0


def main():
    if '--auto' in sys.argv:
        return _self_check()
    if '--cuanto' in sys.argv:
        g = Guarda()
        ks = g.dias()
        print('   🗄️ %d archivo(s) de la temporada' % len(ks))
        return 0
    if '--horas' in sys.argv:
        h = horas()
        print('   🎧 %d cuenta(s) · %.0f horas en total' % (len(h), sum(h.values()) / 60))
        return 0
    return correr(aplicar='--aplicar' in sys.argv)


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    raise SystemExit(main() or 0)
