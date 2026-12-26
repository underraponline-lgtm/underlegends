# -*- coding: utf-8 -*-
"""📣 LO QUE LA GENTE AVISA QUE ESTÁ MAL EN UNA LLAVE, A ✅ DECIDIR.

    python bot/reportes.py             qué pasaría (no escribe nada)
    python bot/reportes.py --aplicar   lo anota en `Pendientes`
    python bot/reportes.py --auto      self-check, sin red

🔑 Dlx, 28/09/2026, a «"Reportar un error" en cada llave: quien ve mal su
batalla la marca desde la página y va a ✅ Decidir, nunca por DM»: *«ok»*.
La página lo manda al Worker (`/api/avisos/reportar`) con la sesión de Mi
cuenta —quién es lo dice Discord—, el objeto lo guarda y deja los últimos en
KV (`reportes`), y esto los anota en `Pendientes` como «Reporte». ✅ Decidir
los muestra en la sección de su evento, con «Ya lo revisé».

⚠️ SIN MEMORIA PROPIA, A PROPÓSITO: `pendientes.anotar_varios()` no repite una
fila con el mismo detalle, y el detalle lleva el número del reporte (`#<id>`).
Leer la misma cola en cada corrida no duplica nada.

⚠️ NUNCA POR DM, y el Discord ID de quien reportó no se escribe en la hoja:
va su nombre de la Lista, o «una cuenta de Discord».
"""
import datetime as dt
import io
import json
import os
import re
import sys
import time

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (BASE, SCR, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

#: la clave de KV que escribe el objeto (`colaReportes()` en `bot/avisos.js`)
COLA = 'reportes'
#: qué se puede reportar: las mismas claves que `QUE_REPORTE` del Worker
QUE = {'ganador': 'El ganador está mal', 'gente': 'Falta o sobra alguien',
       'nombre': 'Un nombre está mal', 'otro': 'Otra cosa',
       # 🚩 reportar usuario (21/10/2026): `perfil:<clave>`, ver `validarReporte()` de avisos.js
       'perfil': 'Algo de su perfil',
       # 🛡️ (16/11/2026) lo que corrigió el staff de un servidor en su llave, y lo que sugirió un asistente (`socioLlave()`)
       'staff': 'Lo corrigió el staff del servidor', 'sugerencia': 'Una sugerencia del staff del servidor',
       # 👀 (01/12/2026) «Algo está mal» de «¿Lo leí bien?»: quien publicó la llave (o su staff) vio cómo la leyó el bot
       # (`bot/lo_lei_bien.py`; el formulario, `lb:m:` en bot/worker.js)
       'organizador': 'El organizador dice que algo está mal'}


def leer():
    """La cola de KV, o `None` si no se pudo leer (no es lo mismo que vacía)."""
    import requests
    import subir_datos as SD
    import fotos as F
    s = requests.Session()
    s.headers['Authorization'] = 'Bearer ' + F.env('CLOUDFLARE_API_TOKEN')
    try:
        # ⚠️ POR `bulk/get`, como `avisos_personales.encolar()`: el de a una da
        # el valor viejo un rato después de escribir
        r = s.post('%s/bulk/get' % SD.API, json={'keys': [COLA]}, timeout=30)
        v = ((r.json().get('result') or {}).get('values') or {}).get(COLA)
        v = v.get('value') if isinstance(v, dict) else v
        return json.loads(v) if isinstance(v, str) else (v or [])
    except (ValueError, OSError):
        return None


def _nombres():
    """`{discord_id: nombre}` de la Lista."""
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            return {str(r.get('discord_id')): (r.get('raw') or r.get('full'))
                    for r in json.load(f) or [] if r.get('discord_id')}
    except (OSError, ValueError):
        return {}


def _et(ms):
    try:
        from zoneinfo import ZoneInfo
        t = dt.datetime.fromtimestamp(int(ms) / 1000, ZoneInfo('America/New_York'))
    except Exception:                                    # noqa: BLE001
        return ''
    return t.strftime('%d/%m ') + t.strftime('%I:%M %p').lstrip('0') + ' ET'


def filas(cola, nombres):
    """`[(tipo, origen, detalle, match)]` para `pendientes.anotar_varios()`.

    📣 Sólo los ABIERTOS: lo que Dlx ya decidió desde el Dashboard (`estado`, 13/10/2026) no se pregunta otra vez en
    ✅ Decidir, y `pendientes.barrer()` cierra la fila si ya estaba (`cerrados()`)."""
    out = []
    for r in cola or []:
        if not isinstance(r, dict) or not r.get('id') or r.get('estado'):
            continue
        llave = str(r.get('llave') or '')
        # 🏟️ y las ligas (14/10/2026): «liga fmh-carimex»
        origen = ('evento #%s' % llave if llave.isdigit() else 'liga %s' % llave[5:] if llave.startswith('liga:')
                  else 'perfil de %s' % llave[7:] if llave.startswith('perfil:') else 'llave en vivo')
        texto = str(r.get('texto') or '').strip()
        bat = str(r.get('batalla') or '').strip()
        det = '%s%s%s · #%s' % (QUE.get(r.get('que'), QUE['otro']), (': ' + texto) if texto else '',
                                (' · ' + bat) if bat else '', r['id'])
        quien = nombres.get(str(r.get('quien') or '')) or 'una cuenta de Discord'
        out.append(('Reporte', origen, det[:400], ('Lo mandó %s, %s' % (quien, _et(r.get('t')))).strip(', ')))
    return out


def abiertos_liga(cola=None):
    """Los reportes de una liga que nadie cerró: `[{id, liga, t}]` (`t` en milisegundos), o `None` si la cola no se pudo leer.
    Sin quién lo mandó ni qué escribió: va a `datos/ligas_control.json`, que es público."""
    cola = leer() if cola is None else cola
    if cola is None:
        return None
    return [{'id': r['id'], 'liga': str(r['llave'])[5:], 't': int(r.get('t') or 0)} for r in cola if isinstance(r, dict)
            and r.get('id') and not r.get('estado') and str(r.get('llave') or '').startswith('liga:')]


def cerrados(cola=None):
    """Los números de los reportes que Dlx ya decidió desde el Dashboard (`{'4', '7'}`): su fila de ✅ Decidir se
    cierra sola (`pendientes._resuelto_ya()`). Vacío si la cola no se pudo leer."""
    cola = leer() if cola is None else cola
    return {str(r.get('id')) for r in cola or [] if isinstance(r, dict) and r.get('id') and r.get('estado')}


# ══ 📣 CORREGIR DESDE EL DASHBOARD ══════════════════════════════════════════════════════════════════════════════════
# 🔑 Dlx, 13/10/2026, a la lista de reportes del Dashboard: *«me llegaron los reportes pero ¿qué acciones puedo hacer
# acá?»*, y a la propuesta de botones, *«Sí, todas»*. Hasta acá un reporte sólo se podía marcar «Ya lo revisé» en
# ✅ Decidir, y lo que pedían cuatro de los siete no tenía arreglo en ningún lado: «Agus» es un nombre común, el lector
# une por nombre, y todo «Agus» iba a Agus 🇦🇷 —la #464 era AGUSTÍN51K y la #423 y la #429 un Agustin 🇺🇾—.
#
# Lo que Dlx elige viaja con el reporte (`estado` = `corregir`, `fix`) y esto lo aplica:
#   · NOMBRE: la regla para ESE evento en `datos/decisiones.json` (`quien`), que el lector respeta cada vez que relee
#     la llave (`llaves_a_entrada.otro_en_evento()`); y como el ciclo relee sólo los últimos 25 mensajes de cada
#     canal, las filas ya escritas se corrigen en su lugar (`resultados.renombrar()`) y la llave de la página también.
#   · GANADOR: la regla (`ganador`), que el lector aplica aunque la llave diga otro (`ganador_forzado()`). Se da por
#     aplicada cuando la llave de la página lo muestra; si no aparece en `ESPERA_GANADOR_MIN`, la llave es vieja y
#     el ciclo ya no la relee: vuelve como «no pude», para recalcularla a mano (`herramientas/recalcular_t1.py`).
# Y le avisa al objeto (`/avisos/reportes-estados`), que le deja el aviso en la campana a quien reportó.

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
LLAVES = os.path.join(BASE, 'datos', 'llaves_t1.json')
#: cuánto se espera a que el lector aplique un ganador corregido: dos corridas del ciclo y algo
ESPERA_GANADOR_MIN = 75
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]{2}')
_SEP = re.compile(r'(\s*[,+&]\s*)')


def _norm(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', _BANDERA.sub('', str(s or '')))
    return ''.join(c for c in s if c.isalnum()).lower()


def _cc_de(s):
    """La bandera de un nombre, como código ISO en minúscula («Agustin 🇺🇾» -> 'uy'), o ''."""
    m = _BANDERA.search(str(s or ''))
    return ''.join(chr(ord(c) - 0x1F1E6 + ord('a')) for c in m.group(0)) if m else ''


def _sin_bandera(s):
    return re.sub(r'\s+', ' ', _BANDERA.sub('', str(s or ''))).strip()


def _fix(r):
    f = r.get('fix')
    if isinstance(f, str):
        try:
            f = json.loads(f) if f else None
        except ValueError:
            f = None
    return f if isinstance(f, dict) else None


def _nombres_de_llave(L):
    """Cada nombre que aparece en una llave de la página, una vez: los de la tabla y cada parte de cada lado."""
    vistos = []
    for r in L.get('tabla') or []:
        vistos.append(str(r[0]))
    for ro in L.get('rondas') or []:
        for b in ro.get('b') or []:
            for lado in list(b[0] or []) + [b[1] or '']:
                vistos += [p for i, p in enumerate(_SEP.split(str(lado))) if not i % 2 and p.strip()]
    out = []
    for x in vistos:
        if x.strip() and x not in out:
            out.append(x.strip())
    return out


def renombrar_llave(L, variantes, nuevo):
    """La llave de la página con `nuevo` donde decía alguna de `variantes` (normalizadas). Cuántos cambió."""
    n = [0]

    def cambia(x):
        partes = _SEP.split(str(x or ''))
        out = []
        for i, p in enumerate(partes):
            if not i % 2 and _norm(p) in variantes:
                n[0] += 1
                p = nuevo
            out.append(p)
        return ''.join(out)
    for r in L.get('tabla') or []:
        r[0] = cambia(r[0])
    for ro in L.get('rondas') or []:
        for b in ro.get('b') or []:
            b[0] = [cambia(x) for x in b[0] or []]
            b[1] = cambia(b[1])
    return n[0]


#: 🆔 un ID de Discord suelto o pegado como mención (<@123…> / <@!123…>)
RE_ID = re.compile(r'\s*(?:<@!?(\d{15,22})>|(\d{15,22}))\s*')


def nombre_de_id(padron, texto):
    """🆔 El nombre de la Lista de quien tiene ese ID de Discord (la misma búsqueda que «quien lo mandó» en `destino()`),
    o `None` si `texto` no es un ID. `ValueError` si es un ID que no es de nadie: un ID nunca crea gente."""
    m = RE_ID.fullmatch(str(texto or ''))
    if not m:
        return None
    did = m.group(1) or m.group(2)
    fila = next((x for x in padron or [] if str(x.get('discord_id') or '') == did), None)
    nom = (fila or {}).get('raw') or (fila or {}).get('full') or ''
    if not nom:
        raise ValueError('el ID %s no es de nadie de la Lista de Raperos' % did)
    return nom


def destino(fix, quien, porclave, padron):
    """`(nombre, cc)` de a quién le corresponde el nombre: el de la Lista tal como lo resuelve el motor. `ValueError`
    con el porqué si no se puede. Alguien que no está en la Lista se queda con un nombre que no choque con nadie:
    «Agustin 🇺🇾» es «agustin», que es alias de Agus, así que queda «Agustin UY»."""
    from comun.claves import clave
    if fix.get('reporta'):
        fila = next((x for x in padron if str(x.get('discord_id') or '') == str(quien or '')), None)
        nom = porclave.get(clave((fila or {}).get('raw') or (fila or {}).get('full') or ''))
        if not nom:
            raise ValueError('quien lo reportó no está en la Lista de Raperos')
        return nom, None
    # 🆔 «es» o «nuevo» pueden ser un ID de Discord: es alguien que ya está en la Lista, nunca alguien nuevo
    por_id = nombre_de_id(padron, fix.get('es') or fix.get('nuevo'))
    if fix.get('es') or por_id is not None:
        nom = porclave.get(clave(por_id if por_id is not None else fix['es']))
        if not nom:
            raise ValueError('«%s» no está en la Lista de Raperos' % (por_id or fix['es']))
        return nom, None
    base, cc = _sin_bandera(fix.get('nuevo')), _cc_de(fix.get('nuevo'))
    if not clave(base):
        raise ValueError('falta el nombre de la persona nueva')
    cands = [base] + (['%s %s' % (base, cc.upper())] if cc else []) + ['%s %d' % (base, i) for i in range(2, 9)]
    for c in cands:
        if clave(c) not in porclave:
            return c, cc
    raise ValueError('no encontré un nombre libre para «%s»' % base)


def corregir_nombre(r, fix, L, decis, resolver, padron, aplicar):
    """Un nombre de una llave era otra persona. `(estado, qué)`; levanta `ValueError` si no se puede."""
    import resultados as RES
    from comun.claves import clave
    viejo_txt = str(fix.get('nombre') or '').strip()
    viejo = resolver(viejo_txt)
    porclave = resolver.padron
    # todas las formas en que esa persona aparece escrita en la llave: «Agus», «agus🇦🇷», «agustin»…
    variantes = {_norm(x): x for x in _nombres_de_llave(L) if clave(resolver(x)) == clave(viejo) or _norm(x) == _norm(viejo_txt)}
    if not variantes:
        # ⚠️ IDEMPOTENTE: si ya se aplicó —en una corrida anterior, o por otro reporte de la misma llave que pedía lo
        # mismo (el #4 y el #7 de la #423)—, la llave ya no lo tiene: vale la regla que quedó para ese nombre
        pre = '%s · %s · %s · ' % (L['nombre'], L['sv'], L['fecha'])
        hecho = next((v for k, v in (decis.get('quien') or {}).items() if isinstance(v, dict) and k.startswith(pre)
                      and _norm(k[len(pre):]) == _norm(viejo_txt)), None)
        if hecho:
            return 'aplicado', '«%s» en la #%s ahora es %s' % (_sin_bandera(viejo_txt), fix['n'], hecho.get('es'))
        raise ValueError('«%s» no está en la llave #%s' % (viejo_txt, fix['n']))
    nuevo, cc = destino(fix, r.get('quien'), porclave, padron)
    if clave(nuevo) == clave(viejo):
        raise ValueError('en la #%s ya es %s' % (fix['n'], nuevo))
    if cc is None:
        paises, _cl = RES._pais_de()
        cc = paises.get(clave(nuevo), '')
    q = decis.setdefault('quien', {})
    q.setdefault('_leeme', 'Quién era de verdad un nombre de UNA llave: «evento · servidor · fecha · nombre» -> '
                 '{"es": persona}. Lo decide Dlx desde un reporte en el Dashboard (13/10/2026) y lo lee '
                 'llaves_a_entrada.otro_en_evento(); bot/reportes.py corrige además las filas ya escritas.')
    for txt in variantes.values():
        q['%s · %s · %s · %s' % (L['nombre'], L['sv'], L['fecha'], txt)] = {
            'es': nuevo, 'antes': viejo, 'cuando': _et(int(time.time() * 1000)), 'por': '%s (Dashboard)' % (fix.get('por') or 'Dlx'),
            'reporte': r.get('id'), 'nota': str(r.get('texto') or '')[:200]}
    celdas = RES.renombrar(fix['n'], viejo, nuevo, cc, dry=not aplicar)
    en_llave = renombrar_llave(L, set(variantes), nuevo)
    print('      #%s «%s» → %s · Resultados %d · 1v1 %d · llave %d'
          % (fix['n'], viejo, nuevo, celdas.get('Resultados', 0), celdas.get('1v1', 0), en_llave))
    return 'aplicado', '«%s» en la #%s ahora es %s' % (_sin_bandera(viejo_txt), fix['n'], nuevo)


def reafirmar(decis, llaves, aplicar):
    """🔁 TODAS LAS REGLAS `quien`, OTRA VEZ SOBRE LO ESCRITO, en cada corrida. Cuántas celdas volvió a poner.

    13/10/2026, 7:52 PM: el ciclo aplicó las tres de Agus y la corrida GEMELA que esperaba en la cola —sale con el
    código del momento en que se creó, de antes de que la primera guardara la regla— releyó las llaves sin la regla y
    volvió a escribir «Agus». El lector las respeta desde la corrida siguiente, pero sólo en las llaves que todavía
    relee (los últimos 25 mensajes de cada canal). Esto las vuelve a poner en `Resultados`, `1v1` y la llave de la
    página, sea cual sea la edad del evento. Idempotente: con todo en su lugar, no escribe nada."""
    import resultados as RES
    cambios, en_llave = [], 0
    paises = None
    for k, v in (decis.get('quien') or {}).items():
        if k.startswith('_') or not isinstance(v, dict) or not v.get('es') or not v.get('antes'):
            continue
        p = [x.strip() for x in k.split(' · ')]
        if len(p) != 4:
            continue
        n = next((num for num, L in llaves.items() if _norm(L.get('nombre')) == _norm(p[0])
                  and L.get('sv') == p[1] and L.get('fecha') == p[2]), None)
        if not n:
            continue
        en_llave += renombrar_llave(llaves[n], {_norm(p[3]), _norm(v['antes'])}, v['es'])
        if paises is None:
            from comun.claves import clave
            paises = {k2: c for k2, c in RES._pais_de()[0].items()}
        from comun.claves import clave
        cambios.append((n, v['antes'], v['es'], paises.get(clave(v['es']), _cc_de(v.get('es')))))
    if not cambios:
        return 0
    try:
        celdas = RES.renombrar_varios(sorted(set(cambios)), dry=not aplicar)
    except ValueError as e:
        print('   ⚠️ no pude reafirmar las reglas: %s' % e)
        return 0
    n = sum(celdas.values()) + en_llave
    if n:
        print('   🔁 %d regla(s) vueltas a poner: %s en la llave de la página%s' % (
            len(set(cambios)), en_llave, ''.join(' · %s %d' % kv for kv in celdas.items())))
    return n


def limpiar_lado(x):
    """El lado de una llave sin los integrantes que no son nadie y sin la arroba (ver `equipos.no_es_persona()`)."""
    import equipos as EQ
    partes = _SEP.split(str(x or ''))
    if len(partes) == 1:
        s = partes[0]
        return EQ.limpiar(s) if s.strip().startswith('@') and EQ.limpiar(s) else s
    nombres = [p for i, p in enumerate(partes) if not i % 2]
    seps = [p for i, p in enumerate(partes) if i % 2]
    keep = [p if not p.strip().startswith('@') else EQ.limpiar(p) for p in nombres if not EQ.no_es_persona(p)]
    if not keep:
        return x
    return (seps[0] if seps else ', ').join(keep) if len(keep) != len(nombres) or keep != nombres else x


def sin_adornos(llaves, aplicar):
    """🧹 Lo viejo escrito con un «nombre» que no era nadie (`resultados.sin_adornos()`), y la llave de la página igual:
    sus lados sin esos integrantes y su tabla otra vez desde `Resultados`. Cuántas celdas cambió."""
    import resultados as RES
    try:
        celdas, nums = RES.sin_adornos(llaves, dry=not aplicar)
    except (ValueError, RuntimeError) as e:
        print('   ⚠️ no pude limpiar las filas viejas: %s' % e)
        return 0
    filas = celdas.pop('_filas', [])
    en_llave = 0
    for n, L in llaves.items():
        for R in L.get('rondas') or []:
            for b in R.get('b') or []:
                nuevo = [limpiar_lado(x) for x in b[0] or []]
                g = limpiar_lado(b[1]) if len(b) > 1 and b[1] else (b[1] if len(b) > 1 else '')
                if nuevo != b[0] or (len(b) > 1 and g != b[1]):
                    b[0] = nuevo
                    if len(b) > 1:
                        b[1] = g
                    en_llave += 1
        # la tabla, otra vez desde Resultados si cambió en esta corrida o si todavía tiene a alguien que no es nadie (una
        # corrida que se cortó entre escribir Resultados y guardar la llave la dejaba así para siempre)
        import equipos as EQ
        if str(n) in nums or any(EQ.no_es_persona(r[0]) for r in L.get('tabla') or [] if r and r[0]):
            t = sorted(([str(f[4]), str(f[6] or ''), int(float(f[7] or 0))] for f in filas if str(f[0]).strip() == str(n)),
                       key=lambda r: (-r[2], r[0]))
            if t and t != L.get('tabla'):
                L['tabla'] = t
                en_llave += 1
    n_tot = sum(celdas.values()) + en_llave
    if n_tot:
        print('   🧹 filas viejas sin «nombres» que no eran nadie: %s en la llave de la página%s' % (
            en_llave, ''.join(' · %s %d' % kv for kv in celdas.items())))
    return n_tot


def _batalla(L, ronda, lados):
    """La batalla de la llave de la página con esa ronda y esos lados, o None."""
    ks = sorted(_norm(x) for x in lados)
    for ro in L.get('rondas') or []:
        if _norm(ro.get('r')) != _norm(ronda):
            continue
        for b in ro.get('b') or []:
            if sorted(_norm(x) for x in b[0] or []) == ks:
                return b
    return None


def corregir_ganador(r, fix, L, decis, ahora_ms):
    """El ganador de una batalla estaba mal. `(estado, qué)` o `(None, '')` si hay que esperar al lector."""
    b = _batalla(L, fix['ronda'], fix['lados'])
    if b is None:
        raise ValueError('no encontré esa batalla en la llave #%s' % fix['n'])
    qué = 'en la #%s, %s la ganó %s' % (fix['n'], fix['ronda'].lower(), _sin_bandera(fix['ganador']))
    if _norm(b[1]) == _norm(fix['ganador']):
        return 'aplicado', qué
    g = decis.setdefault('ganador', {})
    g.setdefault('_leeme', 'El ganador que Dlx corrigió desde un reporte (13/10/2026), aunque la llave diga otro: '
                 '«evento · servidor · fecha · ronda» -> [{"lados", "ganador"}]. Lo lee llaves_a_entrada.ganador_forzado().')
    k = '%s · %s · %s · %s' % (L['nombre'], L['sv'], L['fecha'], fix['ronda'].lower())
    ks = sorted(_norm(x) for x in fix['lados'])
    lista = [x for x in g.get(k) or [] if sorted(_norm(y) for y in x.get('lados') or []) != ks]
    previo = next((x for x in g.get(k) or [] if sorted(_norm(y) for y in x.get('lados') or []) == ks), None)
    desde = (previo or {}).get('desde_ms') or ahora_ms
    lista.append({'lados': fix['lados'], 'ganador': fix['ganador'], 'cuando': (previo or {}).get('cuando') or _et(ahora_ms),
                  'desde_ms': desde, 'por': '%s (Dashboard)' % (fix.get('por') or 'Dlx'), 'reporte': r.get('id')})
    g[k] = lista
    if ahora_ms - desde > ESPERA_GANADOR_MIN * 60000:
        return 'no_pude', ('la llave #%s ya no la relee el ciclo: hay que recalcularla '
                           '(herramientas/recalcular_t1.py)' % fix['n'])
    print('      #%s %s: la regla está, la aplica el lector en la próxima corrida' % (fix['n'], qué))
    return None, ''


def corregir_no_cuenta(r, fix, L, decis, ahora_ms):
    """🚫 La llave entera no cuenta (05/11/2026, Dlx, por la #567: «si no cuenta pero como decido eso yo?»). Es la misma
    decisión que un «No cuenta» de ✅ Decidir: `procesar_entrada.sacar_descartados()` la saca del ranking y el lector no la
    vuelve a cargar. Si Dlx cambia de idea, se saca esta línea de `decisiones.json` y vuelve a entrar sola. `(estado, qué)`."""
    clave = '%s · %s · %s' % (L.get('nombre'), L.get('sv'), L.get('fecha'))
    decis.setdefault('eventos', {})[clave] = {
        'decision': 'no cuenta', 'cuando': _et(ahora_ms), 'por': '%s (un reporte)' % (fix.get('por') or 'Dlx'),
        'nota': 'el reporte #%s: «%s»' % (r.get('id'), str(r.get('texto') or '')[:200])}
    return 'aplicado', 'esa llave ya no cuenta para el ranking'


# ══ 🔎 LA EVIDENCIA DE CADA REPORTE ═════════════════════════════════════════════════════════════════════════════════
# 🔑 Dlx, 13/10/2026: *«para cada cosa necesitaremos evidencia y soporte… no necesariamente evidencia que el usuario
# adjunte, pero que el bot nos dé evidencia»*, y mirando «yo no rapee esta compe»: *«¿pero quién lo dice? necesitamos
# información también»*. Lo que el bot ya tiene y sirve de prueba, dicho en una línea cada cosa:
#   · QUIÉN LO MANDÓ: su nombre en la Lista y su cuenta. Antes sólo salía si tenía perfil en la página (`idk`).
#   · LAS INSCRIPCIONES de ese servidor en las horas antes de la llave, con la cuenta que las escribió: la firma
#     Discord, así que es la prueba más fuerte. Con ellas apareció que el «Agustin 🇺🇾» de la #423 y la #429 era EIDP
#     («Agustín la reliquia 🇺🇾», seis veces) y no alguien nuevo.
#   · LA LLAMADA de ese evento (`voz:<SV>`, 14 días): quién estaba mientras se jugó.
#   · LO QUE YA SE DECIDIÓ: `akas_a_mano.json` (`por_servidor`) y `decisiones.json` (`quien`).
# Y una SUGERENCIA cuando la prueba apunta a una sola persona. ⚠️ ES UNA PISTA: decide Dlx (la identidad no se
# interpreta). Viaja al objeto con el reporte y se borra con él, a los 14 días.

#: cuántas horas antes de la llave se mira quién se anotó (una inscripción es de las horas antes del evento)
INSC_ANTES_H = 30
_MULTI = re.compile(r'\+|,|&|\by\b|/')


def _ms_link(link):
    """La hora de un mensaje de Discord, de su link (el snowflake la trae), en ms. `None` si no se puede."""
    try:
        return ((int(str(link).rstrip('/').split('/')[-1]) >> 22) + 1420070400000)
    except (ValueError, IndexError):
        return None


def _ms_iso(iso):
    try:
        t = dt.datetime.fromisoformat(str(iso).replace('Z', '+00:00'))
    except ValueError:
        return None
    if t.tzinfo is None:
        t = t.replace(tzinfo=dt.timezone.utc)
    return int(t.timestamp() * 1000)


def _parecido(a, b):
    """¿Dos nombres son el mismo escrito distinto? Igual, o uno es el principio del otro (con 4 letras o más)."""
    a, b = _norm(re.sub(r'\(.*?\)', '', str(a or ''))), _norm(re.sub(r'\(.*?\)', '', str(b or '')))
    if not a or not b:
        return False
    return a == b or (min(len(a), len(b)) >= 4 and (a.startswith(b) or b.startswith(a)))


def _inscripciones():
    try:
        with io.open(os.path.join(BASE, 'datos', 'anuncios.json'), encoding='utf-8') as f:
            return (json.load(f) or {}).get('inscripciones') or []
    except (OSError, ValueError):
        return []


def evidencia(r, L, ins, padron, decis, mano, resolver=None, voz=None):
    """`{quien, lineas: [[icono, texto]], sugerencia}` de un reporte. Pura: lo de afuera entra por argumento."""
    did = str(r.get('quien') or '')
    por_id = {str(p.get('discord_id')): p for p in padron if p.get('discord_id')}
    yo = por_id.get(did) or {}
    nom_yo = yo.get('full') or yo.get('raw') or ''
    cuenta = lambda d, u='': ((por_id.get(str(d)) or {}).get('full') or ('la cuenta @%s, que no está en la Lista' % u if u else  # noqa: E731
                              'una cuenta que no está en la Lista'))
    lineas, sug = [], None
    user = next((x.get('quien') for x in ins if str(x.get('discord_id')) == did and x.get('quien')), '')
    quien = nom_yo or ('@' + user if user else 'una cuenta de Discord que no está en la Lista')
    lineas.append(['👤', 'Lo mandó %s%s.' % (quien, (' (@%s)' % user) if nom_yo and user else '')])
    if not L:
        return {'quien': quien, 'lineas': lineas, 'sugerencia': None}
    t0 = min([t for t in (_ms_link(x) for x in L.get('links') or []) if t] or [0]) or None
    sv = L.get('sv')
    W = []
    if t0:
        W = [x for x in ins if x.get('servidor') == sv and _ms_iso(x.get('cuando')) is not None
             and t0 - INSC_ANTES_H * 3600000 <= _ms_iso(x['cuando']) <= t0 + 2 * 3600000]
    nombres = _nombres_de_llave(L)
    res = resolver or (lambda x: x)
    from comun.claves import clave
    # 1) quien lo mandó: ¿se anotó? ¿con qué nombre? ¿qué nombre de la llave se le parece?
    mias = [x for x in W if str(x.get('discord_id')) == did]
    if t0:
        lineas.append(['🕒', 'La llave se publicó el %s.' % _et(t0)])
    if not W:
        lineas.append(['📝', 'No tengo las inscripciones de ese evento.'])
    elif mias:
        # con la hora: dos eventos el mismo día en el mismo servidor no se separan de otra forma
        lineas.append(['📝', '%s se anotó en %s: %s.' % (quien, sv, ', '.join(
            '«%s» (%s)' % (x['texto'][:40], _et(_ms_iso(x['cuando']))) for x in mias[:3]))])
        for x in mias:
            for n in nombres:
                if _parecido(n, x['texto']) and nom_yo and clave(res(n)) != clave(res(nom_yo)):
                    lineas.append(['🔗', '«%s» de la llave se parece a lo que escribió, y se lo dimos a %s.' % (n, res(n))])
                    sug = sug or {'tipo': 'nombre', 'nombre': n, 'reporta': True, 'es_txt': nom_yo}
    else:
        lineas.append(['📝', '%s no se anotó en %s en las %d horas antes de la llave.' % (quien, sv, INSC_ANTES_H)])
    # ⚔️ el ganador: qué dice la llave de las batallas de quien lo mandó
    if r.get('que') == 'ganador' and nom_yo:
        for ro in L.get('rondas') or []:
            for b in ro.get('b') or []:
                lados = list(b[0] or [])
                if any(clave(res(p)) == clave(res(nom_yo)) for lado in lados for p in _SEP.split(str(lado))[::2]):
                    lineas.append(['⚔️', '%s · %s: la llave dice que ganó %s.' % (ro.get('r'), ' vs '.join(lados), b[1] or '—')])
    # 2) lo que el bot le dio a quien lo mandó en esa llave, y quién se anotó con ese nombre
    if nom_yo and r.get('que') != 'ganador':
        suyos = [n for n in nombres if clave(res(n)) == clave(res(nom_yo))]
        for n in suyos:
            otros = {}
            for x in W:
                if str(x.get('discord_id')) != did and not _MULTI.search(x.get('texto') or '') and _parecido(n, x['texto']):
                    otros.setdefault(str(x.get('discord_id')), x)
            if suyos and not mias:
                lineas.append(['🏷️', 'La llave dice «%s» y el bot se lo dio a %s por el nombre.' % (n, nom_yo)])
            for d2, x in list(otros.items())[:3]:
                lineas.append(['📝', '«%s» se anotó en %s desde la cuenta de %s.' % (x['texto'][:40], sv, cuenta(d2, x.get('quien')))])
            if len(otros) == 1 and not mias:
                d2 = next(iter(otros))
                p2 = por_id.get(d2)
                if p2:
                    sug = sug or {'tipo': 'nombre', 'nombre': n, 'es': p2.get('raw') or p2.get('full'), 'es_txt': p2.get('full')}
    # 3) la llamada de ese evento (14 días)
    gente = (voz or {}).get('gente') or {}
    if t0 and gente:
        en = {i for i, e in gente.items() if any(t0 - 3600000 <= t <= t0 + 5 * 3600000 for t in e.get('t') or ())}
        if en:
            lineas.append(['🎙️', '%s %s en la llamada mientras se jugó.' % (quien, 'estaba' if did in en else 'no estaba')])
            if sug and sug.get('es_txt') and sug.get('es') and not sug.get('reporta'):
                p2 = next((p for p in padron if (p.get('raw') or p.get('full')) == sug['es']), {})
                if p2.get('discord_id'):
                    lineas.append(['🎙️', '%s %s en la llamada.' % (sug['es_txt'], 'estaba' if str(p2['discord_id']) in en else 'no estaba')])
    # 4) lo que ya se decidió de esos nombres
    for n in nombres:
        for svx, m in (mano.get('por_servidor') or {}).items():
            for a, real in (m or {}).items():
                if _norm(a) == _norm(n):
                    lineas.append(['📌', 'Ya decidiste que en %s «%s» es %s.' % (svx, a, real)])
    for k, v in (decis.get('quien') or {}).items():
        p = k.split(' · ')
        if len(p) == 4 and isinstance(v, dict) and any(_norm(p[3]) == _norm(n) for n in nombres) and not (
                _norm(p[0]) == _norm(L.get('nombre')) and p[2] == L.get('fecha')):
            lineas.append(['📌', 'En %s (%s) ya decidiste que «%s» era %s.' % (p[0], p[1], p[3], v.get('es'))])
    # una línea de cada cosa, sin repetir
    vistas, limpias = set(), []
    for x in lineas:
        if x[1] not in vistas:
            vistas.add(x[1])
            limpias.append(x)
    # 🔎 `sv`: para el filtro por servidor del Dashboard (13/10/2026)
    return {'quien': quien, 'lineas': limpias[:9], 'sugerencia': sug, 'sv': sv or ''}


def _al_objeto(estados, evid=None):
    """Lo aplicado y la evidencia, al objeto (con la clave del ciclo): marca el reporte y avisa en la campana de quien
    lo mandó."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok or not (estados or evid):
        return False
    r = requests.post(WORKER + '/avisos/reportes-estados',
                      data=json.dumps({'estados': estados or {}, 'evidencia': evid or {}}, ensure_ascii=False).encode('utf-8'),
                      headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}, timeout=30)
    return r.ok


def corregir_liga(r, fix, mano, resolver, padron, ligas=None):
    """🏟️ Un nombre de una liga era otra persona (Dlx, 14/10/2026: «Sí, a Reportes»). Queda como el AKA de ESE servidor
    (`mano['por_servidor'][sv]`, que leen `ligas.por_servidor()` y las llaves de ese servidor). `(estado, qué)`;
    `ValueError` si no se puede. Sólo alguien de la Lista o quien lo reportó: una liga no crea gente."""
    import ligas as LG
    from comun.claves import clave
    lid = str(fix.get('liga') or '')
    meta = LG.LIGAS.get(lid)
    if not meta:
        raise ValueError('no conozco la liga «%s»' % lid)
    sv = meta['sv']
    viejo = str(fix.get('nombre') or '').strip()
    d = ligas if ligas is not None else LG.leer()
    bats = ((d.get('ligas') or {}).get(lid) or {}).get('batallas') or []
    escritos = {LG.clave(x) for b in bats for x in (b[3], b[4]) if x}
    ps = (mano.setdefault('por_servidor', {})).setdefault(sv, {})
    ya = {LG.clave(k): v for k, v in ps.items()}
    if fix.get('reporta') or fix.get('es'):
        nuevo, _cc = destino(fix, r.get('quien'), resolver.padron, padron)
    else:
        raise ValueError('una liga no crea gente: elige alguien de la Lista')
    # ⚠️ el nombre puede venir resuelto (la tabla de la página dice «Agus» por «Agustín»): vale si alguna forma escrita
    # en la liga se resuelve a él, y se anotan TODAS esas formas
    formas = sorted({x for b in bats for x in (b[3], b[4]) if x and (LG.clave(x) == LG.clave(viejo)
                                                                     or clave(resolver(x)) == clave(viejo))},
                    key=lambda x: x.lower())
    if not formas and LG.clave(viejo) not in escritos:
        raise ValueError('«%s» no está en %s' % (viejo, meta['n']))
    formas = formas or [viejo]
    if all(clave(ya.get(LG.clave(x), '')) == clave(nuevo) for x in formas):
        return 'aplicado', '«%s» en %s ya es %s' % (viejo, meta['n'], nuevo)
    for x in formas:
        ps[LG.limpio(x) or x] = nuevo
    mano.setdefault('_leeme', [])
    if isinstance(mano['_leeme'], list):
        mano['_leeme'].append('🏟️ %s, %s: en %s «%s» es %s (reporte #%s, %s).'
                              % (sv, _et(int(time.time() * 1000)), meta['n'], '», «'.join(formas), nuevo, r.get('id'),
                                 '%s desde el Dashboard' % (fix.get('por') or 'Dlx')))
    print('      %s «%s» → %s (por_servidor.%s)' % (meta['n'], '», «'.join(formas), nuevo, sv))
    return 'aplicado', '«%s» en %s ahora es %s' % (viejo, meta['n'], nuevo)


#: 🏟️ lo que dice cada motivo de «no cuenta» (`POR_NO_CUENTA` de bot/avisos.js)
POR_NO_CUENTA = {'exhibicion': 'era una exhibición', 'repetida': 'estaba repetida', 'otra_liga': 'era de otra liga',
                 'anulada': 'la anuló su liga', 'no_se_jugo': 'no se jugó'}
#: 🧮 lo que dice cada motivo de puntos sueltos (`POR_PUNTOS` de bot/avisos.js)
POR_PUNTOS = {'bono': 'un bono de su liga', 'penalizacion': 'una penalización', 'df': 'un DF',
              'falta': 'lo que su tabla tiene y ninguna batalla explica', 'otro': 'un ajuste de su liga'}


def cambio_de_liga(fix):
    """🏟️ Un reporte de liga corregido con un cambio de liga (18/11/2026, `validarDecisionReporte()` de bot/avisos.js):
    el objeto ya lo guardó en `liga_cambios` y `ligas.aplicar_cambios()` lo aplica en esta misma corrida o en la
    siguiente, así que acá sólo se da por corregido y se dice qué cambió, en palabras, para la campana de quien lo mandó.
    `(estado, qué)`; `ValueError` si la liga no existe. Pura salvo `LIGAS`."""
    import ligas as LG
    meta = LG.LIGAS.get(str(fix.get('liga') or ''))
    if not meta:
        raise ValueError('no conozco la liga «%s»' % fix.get('liga'))
    c = fix.get('cambio') or {}
    t, d = c.get('tipo'), c.get('dato') or {}
    par = ('%s vs %s' % (d['a'], d['b'])) if d.get('a') and d.get('b') else 'esa batalla'
    que = (
        '%s jugó de invitado: no entra a la tabla' % d.get('quien') + ('' if not d.get('bat') else ' (%s)' % par)
        if t == 'invitado' else
        '%s no cuenta: %s' % (par, POR_NO_CUENTA.get(d.get('por'), 'no era de la liga')) if t == 'no_cuenta' else
        '%s la ganó %s, %s' % (par, d.get('gana'), 'en réplica' if d.get('como') == 'replica' else 'directo') if t == 'ganador' else
        'se cargó %s vs %s (ganó %s)' % (d.get('a'), d.get('b'), d.get('gana')) if t == 'cargar' else
        '%s: %s' % (d.get('nombre'), 'ganó por DF' if d.get('pts') == 3 else 'no vino nadie') if t == 'df' else
        '«%s» es %s en esta liga' % (d.get('nombre'), d.get('es')) if t == 'nombre' else
        'en %s, «%s» era %s' % (par, d.get('de'), d.get('es')) if t == 'lado' else
        '%s: %+d %s (%s)' % (d.get('nombre'), d.get('pts') or 0, 'punto' if abs(d.get('pts') or 0) == 1 else 'puntos',
                             POR_PUNTOS.get(d.get('por'), 'ajuste')) if t == 'puntos' else
        'la temporada la ganó %s' % d.get('c') if t == 'campeon' else 'cambio de liga')
    return 'aplicado', '%s, en %s' % (que, meta['n'])


def corregir(cola, aplicar=False):
    """Lo que Dlx eligió corregir desde el Dashboard (`estado` = `corregir`), y la evidencia de cada reporte que todavía
    no se cerró (ver `evidencia()`). Cuántos se aplicaron."""
    pend = [(r, _fix(r)) for r in cola or [] if isinstance(r, dict) and r.get('estado') == 'corregir']
    pend = [(r, f) for r, f in pend if f and (str(f.get('n') or '').isdigit() or f.get('liga'))]
    abiertos = [r for r in cola or [] if isinstance(r, dict) and r.get('id')
                and (r.get('estado') or '') in ('', 'corregir', 'no_pude')]
    print('   %d corrección(es) esperando · %d reporte(s) abiertos' % (len(pend), len(abiertos)))
    import decidir as DEC
    if not pend and not abiertos and not [k for k in (DEC._decisiones().get('quien') or {}) if not k.startswith('_')]:
        return 0
    import motor
    import decidir as DEC
    import llaves_web as LW
    resolver, _n = motor._resolvedor()
    try:
        with io.open(os.path.join(BASE, 'datos', 'padron.json'), encoding='utf-8') as f:
            padron = json.load(f) or []
    except (OSError, ValueError):
        padron = []
    llaves = LW.leer(LLAVES)
    antes_ll = json.dumps(llaves, ensure_ascii=False, sort_keys=True)
    decis = DEC._decisiones()
    antes_de = json.dumps(decis, ensure_ascii=False, sort_keys=True)
    ahora = int(time.time() * 1000)
    estados = {}
    # 🏟️ lo de las ligas va a `akas_a_mano.json` (`por_servidor`): se lee una vez y se escribe sólo si cambió
    ruta_mano = os.path.join(BASE, 'datos', 'akas_a_mano.json')
    try:
        with io.open(ruta_mano, encoding='utf-8') as f:
            mano_w = json.load(f) or {}
    except (OSError, ValueError):
        mano_w = None
    antes_mano = json.dumps(mano_w, ensure_ascii=False, sort_keys=True)
    for r, fix in pend:
        if fix.get('liga'):
            try:
                if fix.get('tipo') == 'liga_cambio':
                    est, que = cambio_de_liga(fix)
                elif mano_w is None:
                    raise ValueError('no pude leer akas_a_mano.json')
                else:
                    est, que = corregir_liga(r, fix, mano_w, resolver, padron)
            except ValueError as e:
                est, que = 'no_pude', str(e)
            print('   #%s  %s: %s' % (r.get('id'), est or 'esperando', que))
            if est:
                estados[str(r['id'])] = [est, que]
            continue
        L = llaves.get(str(fix['n']))
        try:
            if not L:
                raise ValueError('la llave #%s no está en la página' % fix['n'])
            if fix.get('tipo') == 'nombre':
                est, que = corregir_nombre(r, fix, L, decis, resolver, padron, aplicar)
            elif fix.get('tipo') == 'ganador':
                est, que = corregir_ganador(r, fix, L, decis, ahora)
            elif fix.get('tipo') == 'no_cuenta':
                est, que = corregir_no_cuenta(r, fix, L, decis, ahora)
            else:
                raise ValueError('no sé corregir «%s»' % fix.get('tipo'))
        except ValueError as e:
            est, que = 'no_pude', str(e)
        print('   #%s  %s: %s' % (r.get('id'), est or 'esperando', que))
        if est:
            estados[str(r['id'])] = [est, que]
    # 🔁 y todas las reglas otra vez sobre lo escrito: lo que una corrida vieja haya pisado (ver `reafirmar()`)
    reafirmar(decis, llaves, aplicar)
    # 🧹 y lo viejo escrito con un «nombre» que no era nadie («}», un emoji, la arroba): ver `sin_adornos()`
    sin_adornos(llaves, aplicar)
    # 🔎 la evidencia de cada reporte abierto, con lo que quedó después de corregir
    evid = {}
    try:
        with io.open(os.path.join(BASE, 'datos', 'akas_a_mano.json'), encoding='utf-8') as f:
            mano = json.load(f) or {}
    except (OSError, ValueError):
        mano = {}
    ins = _inscripciones()
    voces = {}
    for r in abiertos:
        if str(r['id']) in estados:
            continue
        L = llaves.get(str(r.get('llave') or ''))
        if L and L.get('sv') not in voces:
            try:
                import en_llamada as EL
                voces[L['sv']] = EL.leer(L['sv'])
            except Exception:                            # noqa: BLE001
                voces[L['sv']] = {}
        ev = evidencia(r, L, ins, padron, decis, mano, resolver, voces.get((L or {}).get('sv')))
        evid[str(r['id'])] = ev
        print('   🔎 #%s %s' % (r['id'], ' · '.join(x[1] for x in ev['lineas'])[:400]))
    if not aplicar:
        print('\n   (simulacro: no escribí nada — corré con --corregir --aplicar)\n')
        return 0
    if json.dumps(decis, ensure_ascii=False, sort_keys=True) != antes_de:
        with io.open(DEC.DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(decis, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if json.dumps(llaves, ensure_ascii=False, sort_keys=True) != antes_ll:
        with io.open(LLAVES, 'w', encoding='utf-8', newline='') as f:
            json.dump(llaves, f, ensure_ascii=False, indent=1, sort_keys=True)
    if mano_w is not None and json.dumps(mano_w, ensure_ascii=False, sort_keys=True) != antes_mano:
        with io.open(ruta_mano, 'w', encoding='utf-8', newline='\n') as f:
            json.dump(mano_w, f, ensure_ascii=False, indent=1)
            f.write('\n')
    if (estados or evid) and not _al_objeto(estados, evid):
        print('   ⚠️ el objeto no contestó: se lo vuelvo a decir en la próxima corrida')
    return sum(1 for x in estados.values() if x[0] == 'aplicado')


def _self_check():
    print('\n  reportes.py — self-check\n')
    mal = 0

    def ok(c, que):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('ok' if c else '🔴', que))

    # 🧹 los lados de la llave sin lo que no era nadie (17/11/2026: #636, #634, #576)
    ok(limpiar_lado('@j.nibbana, <:logocypherhood:1258928534743683176>') == 'j.nibbana'
       and limpiar_lado('Ariaxer, }') == 'Ariaxer' and limpiar_lado('okam🇨🇷 + <:emoji_5:1462319885810925610>') == 'okam🇨🇷'
       and limpiar_lado('0223 🇧🇧, Erian') == '0223 🇧🇧, Erian' and limpiar_lado('Puppy') == 'Puppy'
       and limpiar_lado('@j.nibbana') == 'j.nibbana',
       'el lado de una llave sin el logo, la llave suelta ni la arroba; lo demás, igual')

    cola = [{'id': 7, 'quien': '111', 'llave': '370', 'que': 'ganador', 'texto': 'la final la ganó Paria',
             'batalla': '', 't': 1759118400000},
            {'id': 8, 'quien': '222', 'llave': 'v:1554310239942213663', 'que': 'otro', 'texto': 'x' * 500,
             'batalla': 'octavos', 't': 1759118400000},
            {'quien': '333', 'llave': '1', 'que': 'otro'}]
    _dc = {}
    _nc = corregir_no_cuenta({'id': 13, 'texto': 'nunca pasó'}, {'por': 'Dlx'}, {'nombre': 'COPA', 'sv': 'DDF', 'fecha': '05/11'},
                             _dc, 1793911391541)
    ok(_nc[0] == 'aplicado' and _dc['eventos']['COPA · DDF · 05/11']['decision'] == 'no cuenta'
       and 'nunca pasó' in _dc['eventos']['COPA · DDF · 05/11']['nota'],
       'una llave que no cuenta queda como un «No cuenta» de ✅ Decidir, con quién lo decidió y por qué')
    fs = filas(cola, {'111': 'Hassan'})
    ok(len(fs) == 2, 'un reporte sin número no entra')
    ok(fs[0][:3] == ('Reporte', 'evento #370', 'El ganador está mal: la final la ganó Paria · #7'),
       'el de un evento, con su número y lo que dijo  %s' % (fs[0][:3],))
    ok(fs[0][3].startswith('Lo mandó Hassan, ') and 'ET' in fs[0][3], 'con quién lo mandó, por su nombre')
    ok(fs[1][1] == 'llave en vivo' and fs[1][3].startswith('Lo mandó una cuenta de Discord')
       and len(fs[1][2]) <= 400, 'el de una llave en vivo, sin el ID de quien lo mandó, y corto')
    ok(filas(cola, {}) == filas(cola, {}), 'la misma cola da las mismas filas: `anotar_varios` no repite')
    # 📣 lo decidido desde el Dashboard (13/10/2026)
    cola2 = cola + [{'id': 9, 'quien': '444', 'llave': '464', 'que': 'nombre', 'texto': 'soy yo', 't': 1759118400000,
                     'estado': 'corregir', 'fix': '{"tipo": "nombre", "n": "464", "nombre": "Agus", "reporta": true}'}]
    ok(len(filas(cola2, {})) == 2 and cerrados(cola2) == {'9'} and _fix(cola2[-1])['reporta'] is True,
       'lo que Dlx ya decidió no va a ✅ Decidir, y su fila se cierra')
    L = {'nombre': 'IDS V.2', 'sv': 'URBF', 'fecha': '12/10',
         'tabla': [['NC', 'Campeón', 3000], ['Agus', 'Campeón', 2500]],
         'rondas': [{'r': 'Cuartos', 'b': [[['Agus', 'Korey'], 'Agus', '']]},
                    {'r': 'Final', 'b': [[['Presagio, NC, Agus', 'Guess, Nemi'], 'Presagio, NC, Agus', '']]}]}
    ok(_nombres_de_llave(L)[:3] == ['NC', 'Agus', 'Korey'] and 'Presagio' in _nombres_de_llave(L),
       'los nombres de una llave: la tabla y cada parte de cada lado, una vez')
    n_ll = renombrar_llave(L, {'agus'}, 'AGUSTÍN51K')
    ok(n_ll == 5 and L['tabla'][1][0] == 'AGUSTÍN51K' and L['rondas'][1]['b'][0][0][0] == 'Presagio, NC, AGUSTÍN51K'
       and L['rondas'][0]['b'][0][1] == 'AGUSTÍN51K' and L['tabla'][0][0] == 'NC',
       'la llave de la página cambia el nombre en la tabla, en los lados (también en un equipo) y en el ganador')
    pc = {'agus': 'Agus', 'agustin': 'Agus', 'agustin51k': 'AGUSTÍN51K'}
    pad = [{'raw': 'AGUSTÍN51K', 'discord_id': '444'}]
    ok(destino({'reporta': True}, '444', pc, pad) == ('AGUSTÍN51K', None)
       and destino({'es': 'agustín51k'}, '1', pc, pad) == ('AGUSTÍN51K', None)
       and destino({'nuevo': 'Agustin 🇺🇾'}, '1', pc, pad) == ('Agustin UY', 'uy')
       and destino({'nuevo': 'Zeta'}, '1', pc, pad) == ('Zeta', ''),
       'a quién va: quien lo reportó o uno de la Lista, por su nombre de la Lista; uno nuevo, con un nombre que no '
       'sea el alias de otro («Agustin 🇺🇾» → «Agustin UY»)')
    try:
        destino({'reporta': True}, '999', pc, pad)
        ok(False, 'quien reportó sin estar en la Lista tiene que fallar')
    except ValueError:
        ok(True, 'quien reportó sin estar en la Lista: no se inventa')
    pad_id = [{'raw': 'AGUSTÍN51K', 'discord_id': '444444444444444444'}]
    ok(destino({'es': '444444444444444444'}, '1', pc, pad_id) == ('AGUSTÍN51K', None)
       and destino({'es': '<@!444444444444444444>'}, '1', pc, pad_id) == ('AGUSTÍN51K', None)
       and destino({'nuevo': '<@444444444444444444>'}, '1', pc, pad_id) == ('AGUSTÍN51K', None),
       'un ID de Discord (suelto o como mención) es quien lo tiene en el padrón, también en «alguien que no está»')
    try:
        destino({'nuevo': '999999999999999999'}, '1', pc, pad_id)
        ok(False, 'un ID que no es de nadie tiene que fallar')
    except ValueError as e:
        ok('no es de nadie' in str(e), 'un ID que no es de nadie no crea a nadie: falla y dice por qué')
    dec = {}
    Lg = {'nombre': 'COPA', 'sv': 'ACAD', 'fecha': '03/10',
          'rondas': [{'r': 'Final', 'b': [[['Zetryko', 'Abyssus'], 'Zetryko', '']]}]}
    g1 = corregir_ganador({'id': 3}, {'n': '401', 'ronda': 'Final', 'lados': ['Zetryko', 'Abyssus'], 'ganador': 'Zetryko'},
                          Lg, dec, 1000)
    g2 = corregir_ganador({'id': 5}, {'n': '401', 'ronda': 'Final', 'lados': ['Abyssus', 'Zetryko'], 'ganador': 'Abyssus'},
                          Lg, dec, 1000)
    g3 = corregir_ganador({'id': 5}, {'n': '401', 'ronda': 'Final', 'lados': ['Abyssus', 'Zetryko'], 'ganador': 'Abyssus'},
                          Lg, dec, 1000 + (ESPERA_GANADOR_MIN + 1) * 60000)
    ok(g1[0] == 'aplicado' and g2 == (None, '') and len(dec['ganador']['COPA · ACAD · 03/10 · final']) == 1
       and dec['ganador']['COPA · ACAD · 03/10 · final'][0]['ganador'] == 'Abyssus' and g3[0] == 'no_pude',
       'el ganador: si la llave ya lo dice, está; si no, queda la regla para el lector, y si no aparece a tiempo, la '
       'llave es vieja y se dice  %s' % ([g1, g2, g3],))
    # 🏟️ un nombre de una liga (14/10/2026): queda como el AKA de ese servidor, sólo si está en la liga y es de la Lista
    class _R:
        padron = {'forcegp': 'ForceGP', 'agustin51k': 'AGUSTÍN51K', 'mco': 'MCO'}

        def __call__(self, x):
            return {'agustin': 'Agus'}.get(_norm(x), x)
    lg = {'ligas': {'fmh-carimex': {'batallas': [['1', 't', None, 'FORCE', 'MCO', 'MCO', 'directa', ''],
                                                   ['2', 't', None, 'Agustín', 'MCO', 'MCO', 'directa', '']]}}}
    pad = [{'raw': 'ForceGP', 'discord_id': '884190151180447744'}]
    mano = {'por_servidor': {}}
    a1 = corregir_liga({'id': 1, 'quien': '884190151180447744'}, {'liga': 'fmh-carimex', 'nombre': 'FORCE', 'reporta': True},
                       mano, _R(), pad, lg)
    a2 = corregir_liga({'id': 2}, {'liga': 'fmh-carimex', 'nombre': 'Agus', 'es': 'AGUSTÍN51K'}, mano, _R(), pad, lg)
    a3 = corregir_liga({'id': 3, 'quien': '884190151180447744'}, {'liga': 'fmh-carimex', 'nombre': 'FORCE', 'reporta': True},
                       mano, _R(), pad, lg)
    no = []
    for f in ({'liga': 'fmh-carimex', 'nombre': 'Nadie', 'es': 'MCO'}, {'liga': 'otra', 'nombre': 'FORCE', 'es': 'MCO'},
              {'liga': 'fmh-carimex', 'nombre': 'FORCE', 'nuevo': 'Force X'}):
        try:
            corregir_liga({'id': 4}, f, mano, _R(), pad, lg)
        except ValueError as e:
            no.append(str(e))
    ok(a1[0] == a2[0] == 'aplicado' and mano['por_servidor']['URBF'].get('FORCE') == 'ForceGP'
       and mano['por_servidor']['URBF'].get('Agustín') == 'AGUSTÍN51K' and 'ya es' in a3[1] and len(no) == 3
       and filas([{'id': 5, 'quien': '9', 'llave': 'liga:fmh-carimex', 'que': 'nombre', 't': 1}], {})[0][1] == 'liga fmh-carimex',
       'un nombre de una liga: el AKA de URBF, también si la página lo mostraba resuelto («Agus» por «Agustín»); repetirlo '
       'no cambia nada; un nombre que no está, una liga que no existe o alguien nuevo, no  %s' % (no,))
    # 🏟️ y un reporte corregido con un cambio de liga (18/11/2026): ya lo guardó el objeto, acá se da por corregido
    c1 = cambio_de_liga({'liga': 'fmh-espana', 'cambio': {'tipo': 'invitado', 'dato': {'quien': 'OG'}}})
    c2 = cambio_de_liga({'liga': 'fmh-espana', 'cambio': {'tipo': 'no_cuenta', 'dato': {'bat': '1', 'a': 'ORTIZ', 'b': 'ERIAN',
                                                                                         'por': 'exhibicion'}}})
    try:
        cambio_de_liga({'liga': 'otra', 'cambio': {'tipo': 'invitado', 'dato': {'quien': 'OG'}}})
        c3 = None
    except ValueError as e:
        c3 = str(e)
    ok(c1 == ('aplicado', 'OG jugó de invitado: no entra a la tabla, en FMH España') and c2[0] == 'aplicado'
       and 'exhibición' in c2[1] and c3, 'un reporte de liga corregido con un cambio de liga: queda corregido y dice qué '
       'cambió  %s' % ([c1, c2, c3],))
    try:
        import pendientes as P
        ok('Reporte' in P.TIPOS, '«Reporte» es un tipo de `Pendientes`')
    except Exception as e:                               # noqa: BLE001
        ok(False, 'no pude leer pendientes.TIPOS (%s)' % str(e)[:40])
    # 🎚️ las llaves del Dashboard (11/11/2026): «no cuenta» escribe la línea, «cuenta» la saca sólo si era «no cuenta»
    dl = {'eventos': {'A · FFA · 01/11': {'decision': 'no cuenta'}, 'B · DDF · 02/11': {'decision': 'cuenta'}}}
    h = aplicar_llaves(dl, {'C · SR · 03/11': {'cuenta': False, 'por': 'Mod'}, 'A · FFA · 01/11': {'cuenta': True},
                            'B · DDF · 02/11': {'cuenta': True}, 'X': {'cuenta': 'quizás'}}, 1762800000000)
    ok(dl['eventos']['C · SR · 03/11']['decision'] == 'no cuenta' and 'Mod (Dashboard)' in dl['eventos']['C · SR · 03/11']['por']
       and 'A · FFA · 01/11' not in dl['eventos'] and dl['eventos']['B · DDF · 02/11']['decision'] == 'cuenta'
       and dict(h) == {'A · FFA · 01/11': 'cuenta', 'B · DDF · 02/11': 'nada', 'C · SR · 03/11': 'no cuenta'}
       and no_cuentan(dl) == ['C · SR · 03/11'],
       'las llaves del Dashboard: «no cuenta» escribe la decisión, «cuenta» sólo saca un «no cuenta», y lo raro no hace nada')
    # 🪪 los nombres del staff de cada servidor (16/11/2026): AKA de ese servidor, sólo alguien de la Lista
    _m = {'por_servidor': {'LKR': {'beto': 'Viejo'}}, '_leeme': []}
    _pc = {'ana': 'Ana', 'carla': 'Carla'}
    _h = nombres_socios([{'sv': 'LKR', 'nombre': 'ANITA', 'es': 'ana', 'estado': 'activo', 't': 1},
                         {'sv': 'LKR', 'nombre': 'BETO', 'es': 'Carla', 'estado': 'activo', 't': 2},
                         {'sv': 'CEU', 'nombre': 'X', 'es': 'Nadie', 'estado': 'activo', 't': 3}], _m, _pc)
    _h2 = nombres_socios([{'sv': 'LKR', 'nombre': 'ANITA', 'es': 'ana', 'estado': 'quitado', 't': 4},
                          {'sv': 'LKR', 'nombre': 'ANITA', 'es': 'ana', 'estado': 'quitado', 't': 5}], _m, _pc)
    ok(len(_h) == 2 and len(_h2) == 1 and _m['por_servidor'] == {'LKR': {'BETO': 'Carla'}} and len(_m['_leeme']) == 2,
       'los nombres del staff: «es» alguien de la Lista, por servidor; reemplaza lo de antes, uno de afuera de la Lista no '
       'entra, y quitar lo saca una vez')
    # 🪪 quién es quién de Mods (20/11/2026): juntar va a `pares`, separar a `no_confundir`, lo contrario se va
    _mi = {'pares': [['Zeta', 'Ana']], 'no_confundir': [['Beto', 'Carla', 'Dlx, 01/10: dos'], ['Dani', 'Eva', 'de antes']], '_leeme': []}
    _pi = {'ana': 'Ana', 'carla': 'Carla', 'eva': 'Eva', 'dani': 'Dani'}
    _hi = ident_mods([{'id': 1, 'tipo': 'mismo', 'a': 'BETO', 'b': 'carla', 'estado': 'activo'},
                      {'id': 2, 'tipo': 'otro', 'a': 'zeta', 'b': 'Ana', 'estado': 'activo'},
                      {'id': 3, 'tipo': 'mismo', 'a': 'X', 'b': 'Nadie', 'estado': 'activo'},
                      {'id': 4, 'tipo': 'otro', 'a': 'Dani', 'b': 'Eva', 'estado': 'quitado'}], _mi, _pi)
    _hi2 = ident_mods([{'id': 1, 'tipo': 'mismo', 'a': 'BETO', 'b': 'carla', 'estado': 'activo'},
                       {'id': 2, 'tipo': 'otro', 'a': 'zeta', 'b': 'Ana', 'estado': 'activo'}], _mi, _pi)
    _hi3 = ident_mods([{'id': 1, 'tipo': 'mismo', 'a': 'BETO', 'b': 'carla', 'estado': 'quitado'},
                       {'id': 2, 'tipo': 'otro', 'a': 'zeta', 'b': 'Ana', 'estado': 'quitado'}], _mi, _pi)
    ok(len(_hi) == 2 and not _hi2 and len(_hi3) == 2 and _mi['pares'] == []
       and _mi['no_confundir'] == [['Dani', 'Eva', 'de antes']] and len(_mi['_leeme']) == 2,
       'quién es quién de Mods: juntar va a `pares` y saca el «no confundir» de los dos; separar va a `no_confundir` y saca '
       'el par; nadie de afuera de la Lista; repetir no hace nada; volver atrás saca sólo lo de Mods')
    print('\n  %s\n' % ('todo ok' if not mal else '🔴 %d problema(s)' % mal))
    return 1 if mal else 0


# ══ 🎚️ QUÉ LLAVES CUENTAN, DESDE EL DASHBOARD ══════════════════════════════════
# 🔑 Dlx, 11/11/2026: *«controlar qué llaves cuentan, qué no»*. El Dashboard deja el pedido en el objeto (`duenoLlaveCuenta()`);
# esto lo aplica a `datos/decisiones.json` con la misma línea que un «No cuenta» de ✅ Decidir o de un reporte
# (`corregir_no_cuenta()`), y le dice al objeto cómo quedó (`llavesCiclo()`), que borra lo ya aplicado. «Vuelve a contar»
# saca la línea: la llave vuelve a entrar sola, como dice `corregir_no_cuenta()`. Va en el mismo paso 0c, antes del lector.

def aplicar_llaves(decis, pedidos, ahora_ms):
    """Lo pedido, sobre `decis` (en el lugar). `[(clave, 'no cuenta' | 'cuenta' | 'nada')]`. Pura."""
    ev = decis.setdefault('eventos', {})
    hecho = []
    for clave, p in sorted((pedidos or {}).items()):
        if not isinstance(p, dict) or p.get('cuenta') not in (True, False):
            continue
        if p['cuenta'] is False:
            # 🔴 SIN PISAR LO DEMÁS DE ESE EVENTO (la revisión del 11/11/2026): una entrada de `eventos` puede traer el
            # `campeon`, el `paga` o la `final` que decidió Dlx, y reemplazarla entera los perdía para siempre
            ev[clave] = dict(ev.get(clave) or {}, decision='no cuenta', cuando=_et(ahora_ms), por='%s (Dashboard)' % (p.get('por') or 'Dlx'),
                             nota=str(p.get('motivo') or 'desde «Llaves y fondos» del Dashboard')[:200])
            hecho.append((clave, 'no cuenta'))
        elif (ev.get(clave) or {}).get('decision') == 'no cuenta':
            resto = {k: v for k, v in ev[clave].items() if k not in ('decision', 'cuando', 'por', 'nota')}
            if resto:
                ev[clave] = resto
            else:
                del ev[clave]
            hecho.append((clave, 'cuenta'))
        else:
            hecho.append((clave, 'nada'))
    return hecho


def no_cuentan(decis):
    """Las claves que hoy no cuentan, para el Dashboard."""
    return sorted(k for k, v in ((decis or {}).get('eventos') or {}).items()
                  if not k.startswith('_') and isinstance(v, dict) and v.get('decision') == 'no cuenta')


def llaves_del_dashboard(aplicar=False):
    """Pide al objeto lo que falta aplicar, lo aplica y le avisa cómo quedó. Cuántas se aplicaron."""
    import requests
    import fotos as F
    import clave_ciclo as CC
    import decidir as DEC
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        print('   ⚠️ sin token del bot: las llaves del Dashboard quedan para otra corrida')
        return 0
    decis = DEC._decisiones()
    cab = {'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}

    def al_objeto():
        r = requests.post(WORKER + '/avisos/llaves-ciclo', data=json.dumps({'no_cuentan': no_cuentan(decis)}, ensure_ascii=False).encode('utf-8'),
                          headers=cab, timeout=30)
        return (r.json() or {}).get('pedidos') if r.ok else None
    try:
        pedidos = al_objeto()
    except (OSError, ValueError):
        pedidos = None
    if pedidos is None:
        print('   ⚠️ el objeto no contestó: las llaves del Dashboard quedan para otra corrida')
        return 0
    print('   🎚️ %d llave(s) pedidas desde el Dashboard' % len(pedidos))
    if not pedidos:
        return 0
    hecho = aplicar_llaves(decis, pedidos, int(time.time() * 1000))
    for clave, que in hecho:
        print('      %s → %s' % (clave[:80], que))
    if not aplicar:
        print('   (simulacro: no escribí nada)')
        return 0
    with io.open(DEC.DECISIONES, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(decis, f, ensure_ascii=False, indent=1)
        f.write('\n')
    try:
        al_objeto()
    except (OSError, ValueError):
        print('   ⚠️ no le pude decir al objeto cómo quedó: lo repite la próxima corrida')
    return sum(1 for _c, q in hecho if q != 'nada')


def nombres_socios(filas, mano, porclave):
    """🪪 LOS NOMBRES QUE PUSO EL STAFF DE CADA SERVIDOR (Dlx, 16/11/2026: «me gustan todas las ideas», a «sus
    inscripciones: corregir quién se anotó como quién»; `socioStaff()` de bot/avisos.js, `que: 'nombres'`). Cada uno es
    el AKA de ESE servidor, como `corregir_liga()`: `mano['por_servidor'][sv][nombre] = persona de la Lista`. Sólo
    alguien de la Lista: un servidor no crea gente. Lo quitado se saca si todavía dice eso. Devuelve los cambios."""
    from comun.claves import clave
    hechos = []
    for f in sorted(filas or [], key=lambda x: x.get('t') or 0):
        sv, nombre = str(f.get('sv') or ''), str(f.get('nombre') or '').strip()
        if not sv or not nombre:
            continue
        nom = porclave.get(clave(f.get('es') or ''))
        ps = (mano.get('por_servidor') or {}).get(sv) or {}
        k = next((x for x in ps if clave(x) == clave(nombre)), None)
        if f.get('estado') == 'activo':
            if not nom or (k is not None and clave(ps[k]) == clave(nom)):
                continue
            ps = mano.setdefault('por_servidor', {}).setdefault(sv, {})
            if k is not None and k != nombre:
                del ps[k]
            ps[nombre] = nom
            hechos.append('%s: «%s» es %s' % (sv, nombre, nom))
        elif k is not None and nom and clave(ps[k]) == clave(nom):
            del ps[k]
            hechos.append('%s: «%s» ya no es %s' % (sv, nombre, nom))
    if hechos and isinstance(mano.get('_leeme'), list):
        mano['_leeme'].append('🪪 %s: lo puso el staff de su servidor en su panel: %s.' % (_et(int(time.time() * 1000)), '; '.join(hechos)))
    return hechos


# lo que deja Mods en `no_confundir`, para poder sacarlo cuando Dlx lo vuelve atrás (y no tocar lo de antes)
MARCA_MODS = 'Dlx, desde Mods (el perfil)'


def ident_mods(filas, mano, porclave):
    """🪪 QUIÉN ES QUIÉN DESDE EL PERFIL (Mods, 20/11/2026; sólo Dlx, `modsIdent()` de bot/avisos.js). Cada fila es
    `{id, tipo, a, b, estado}`: `mismo` es «`a` es la misma persona que `b`» y va a `pares` como `[a, b]` (alias y nombre
    real; `b` tiene que estar en la Lista); `otro` es «`a` y `b` son dos personas» y va a `no_confundir` con la marca de
    Mods. Lo activo se asegura en cada corrida (y saca lo contrario sobre los mismos dos); lo quitado se saca si todavía
    está. Por `id`, así la última palabra de Dlx es la que queda. Devuelve los cambios."""
    from comun.claves import clave
    hechos = []
    pares = mano.setdefault('pares', [])
    cuid = mano.setdefault('no_confundir', [])
    mismos = lambda x, y, u, v: {clave(x), clave(y)} == {clave(u), clave(v)}  # noqa: E731
    for f in sorted(filas or [], key=lambda x: int(x.get('id') or 0)):
        a, b = str(f.get('a') or '').strip(), str(f.get('b') or '').strip()
        if not a or not b or clave(a) == clave(b):
            continue
        activo = f.get('estado') == 'activo'
        if f.get('tipo') == 'mismo':
            real = porclave.get(clave(b))
            if not real:
                continue
            ya = [p for p in pares if len(p) == 2 and clave(p[0]) == clave(a) and clave(p[1]) == clave(real)]
            if activo:
                fuera = [c for c in cuid if len(c) >= 2 and mismos(c[0], c[1], a, real)]
                al_reves = [p for p in pares if len(p) == 2 and clave(p[0]) == clave(real) and clave(p[1]) == clave(a)]
                for c in fuera:
                    cuid.remove(c)
                for p in al_reves:
                    pares.remove(p)
                if not ya:
                    pares.append([a, real])
                if not ya or fuera or al_reves:
                    hechos.append('«%s» es %s' % (a, real))
            elif ya:
                for p in ya:
                    pares.remove(p)
                hechos.append('«%s» ya no es %s' % (a, real))
        elif f.get('tipo') == 'otro':
            x, y = porclave.get(clave(a)) or a, porclave.get(clave(b)) or b
            ya = [c for c in cuid if len(c) >= 2 and mismos(c[0], c[1], x, y)]
            if activo:
                juntos = [p for p in pares if len(p) == 2 and mismos(p[0], p[1], x, y)]
                for p in juntos:
                    pares.remove(p)
                if not ya:
                    cuid.append([x, y, MARCA_MODS + ': son dos personas.'])
                if not ya or juntos:
                    hechos.append('%s y %s son dos personas' % (x, y))
            else:
                mios = [c for c in ya if len(c) >= 3 and str(c[2]).startswith(MARCA_MODS)]
                for c in mios:
                    cuid.remove(c)
                if mios:
                    hechos.append('%s y %s: vuelve atrás «son dos»' % (x, y))
    if hechos and isinstance(mano.get('_leeme'), list):
        mano['_leeme'].append('🪪 %s: lo dijo Dlx desde Mods, en el perfil: %s.' % (_et(int(time.time() * 1000)), '; '.join(hechos)))
    return hechos


def _sv_nombres_objeto():
    """Lo de `/avisos/sv-nombres` del Worker (con la clave del ciclo): `{nombres, ident}`, o `None`."""
    try:
        import requests
        import avisar
        import clave_ciclo as CC
        t = avisar._token()
        if not t:
            return None
        r = requests.get(avisar.WORKER + '/avisos/sv-nombres', headers={'x-lg-ciclo': CC.clave(t)}, timeout=20)
        j = r.json() if r.ok else None
    except Exception:                                    # noqa: BLE001
        return None
    return j if isinstance(j, dict) else None


def _nombres_del_objeto():
    """Los nombres del staff de cada servidor, del Worker (`/avisos/sv-nombres`, con la clave del ciclo), o `None`."""
    try:
        import requests
        import avisar
        import clave_ciclo as CC
        t = avisar._token()
        if not t:
            return None
        r = requests.get(avisar.WORKER + '/avisos/sv-nombres', headers={'x-lg-ciclo': CC.clave(t)}, timeout=20)
        j = r.json() if r.ok else None
    except Exception:                                    # noqa: BLE001
        return None
    return j.get('nombres') if isinstance(j, dict) and isinstance(j.get('nombres'), list) else None


def main():
    if '--auto' in sys.argv:
        return _self_check()
    # 🔒 los textos de las inscripciones viven en R2 (bot/insc_privadas.py); adentro del ciclo ya están abiertos
    import insc_privadas
    insc_privadas.abrir()
    if '--corregir' in sys.argv:
        # 🪪 los nombres que puso el staff de cada servidor (16/11/2026), a `akas_a_mano.json` (`por_servidor`); y quién es
        # quién de Mods (20/11/2026, `ident_mods()`), a `pares` y `no_confundir`. Un solo pedido para las dos
        try:
            j = _sv_nombres_objeto() or {}
            de_socios = j.get('nombres') if isinstance(j.get('nombres'), list) else None
            de_mods = j.get('ident') if isinstance(j.get('ident'), list) else None
            if de_socios or de_mods:
                import motor
                resolver, _n = motor._resolvedor()
                ruta = os.path.join(BASE, 'datos', 'akas_a_mano.json')
                with io.open(ruta, encoding='utf-8') as f:
                    mano = json.load(f) or {}
                hechos = nombres_socios(de_socios or [], mano, resolver.padron) + ident_mods(de_mods or [], mano, resolver.padron)
                for h in hechos:
                    print('   🪪 %s' % h)
                if hechos and '--aplicar' in sys.argv:
                    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
                        json.dump(mano, f, ensure_ascii=False, indent=1)
                        f.write('\n')
        except Exception as e:                           # noqa: BLE001  nunca frena las correcciones de los reportes
            print('   ⚠️ los nombres del staff de cada servidor: %s' % str(e)[:120])
    if '--corregir' in sys.argv:
        print('\n══ 📣 LO QUE DLX CORRIGIÓ DESDE EL DASHBOARD ══\n')
        try:
            n = llaves_del_dashboard(aplicar='--aplicar' in sys.argv)
            if n:
                print('   ✅ %d llave(s) aplicada(s)' % n)
        except Exception as e:                           # noqa: BLE001  nunca frena las correcciones de los reportes
            print('   ⚠️ las llaves del Dashboard: %s' % str(e)[:120])
        cola = leer()
        if cola is None:
            print('   ⚠️ no pude leer la cola de KV: nada que corregir')
            return 0
        k = corregir(cola, aplicar='--aplicar' in sys.argv)
        if k:
            print('   ✅ %d aplicada(s)' % k)
        return 0
    print('\n══ 📣 LOS REPORTES DE LA PÁGINA, A ✅ DECIDIR ══\n')
    cola = leer()
    if cola is None:
        print('   ⚠️ no pude leer la cola de KV: sigo sin reportes')
        return 0
    fs = filas(cola, _nombres())
    print('   %d reporte(s) en la cola' % len(fs))
    for _t, o, d, m in fs[-8:]:
        print('      %-14s %s  (%s)' % (o[:14], d[:90], m[:40]))
    if '--aplicar' not in sys.argv or not fs:
        if fs:
            print('\n   (simulacro: no escribí nada — corré con --aplicar)\n')
        return 0
    import pendientes as P
    k = P.anotar_varios(fs)
    print('   ✅ %d nuevo(s) en `Pendientes` (%d ya estaban)' % (k, len(fs) - k))
    return 0


if __name__ == '__main__':
    sys.exit(main())
