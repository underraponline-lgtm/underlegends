# -*- coding: utf-8 -*-
"""📊 CÓMO LEYÓ EL BOT LAS LLAVES DE CADA SERVIDOR, UNA VEZ POR SEMANA — al canal de Logs.

    python bot/salud_lector.py --ver         el informe de la semana que terminó, sin mandar nada
    python bot/salud_lector.py --publicar    lo manda, una vez por semana (el lunes desde las 11 AM ET)
    python bot/salud_lector.py --auto        el self-check

Dlx, 12/10/2026, a «un resumen semanal de cómo lee cada servidor: qué porcentaje entró solo y cuántas necesitaron
✅ Decidir»: *«Si me gusta»*. Por servidor, la semana de lunes 11 AM a lunes 11 AM (la misma de los multiplicadores):

    eventos     las llaves que entraron al ranking (`datos/llaves_t1.json`)
    solos       las que entraron sin ninguna batalla sin ganador (`datos/batallas_sin_ganador.json`)
    finales     las finales que se le preguntaron al organizador con botones, y cuántas contestó (`datos/finales.json`)

🔎 Y LOS NOMBRES QUE PUEDEN SER OTRA PERSONA: el de alguien de la Lista que NO está en el servidor del evento, cuando
en ese servidor hay UNA cuenta que se llama así. Es el caso de «Astral» en FVS UNDER (12/10/2026): la Lista lo juntaba
con el Astral 🇲🇽, que no está en FVS, y en FVS está «astralito.», apodo «astral». ⚠️ Es una alerta y no un arreglo:
la identidad no se interpreta, se pregunta. Necesita el caché de apodos del ciclo (`.cache/apodos_discord.json`).
"""
import datetime as dt
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESTADO = os.path.join(BASE, 'datos', 'salud_lector.json')
ET = dt.timezone(dt.timedelta(hours=-4))


def _leer(rel, defecto):
    try:
        with io.open(os.path.join(BASE, rel), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def _norm(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFKD', str(s or '')) if c.isalnum()).lower()


def semana(ahora=None):
    """`(desde, hasta)` de la semana que terminó: de lunes 11 AM ET a lunes 11 AM ET."""
    ahora = (ahora or dt.datetime.now(dt.timezone.utc)).astimezone(ET)
    lunes = (ahora - dt.timedelta(days=ahora.weekday())).replace(hour=11, minute=0, second=0, microsecond=0)
    if ahora < lunes:
        lunes -= dt.timedelta(days=7)
    return lunes - dt.timedelta(days=7), lunes


def _dia(s):
    try:
        return dt.datetime.strptime(str(s)[:10], '%Y-%m-%d').replace(hour=12, tzinfo=ET)
    except ValueError:
        return None


def _nombres(ev):
    for r in ev.get('rondas') or []:
        for b in r.get('b') or []:
            for lado in (b[0] if b and isinstance(b[0], list) else []):
                for n in re.split(r'\s*[,+&]\s*', str(lado or '')):
                    if n.strip():
                        yield n.strip()


def dudosos(eventos, padron, svs_de, apodos, donde):
    """`[(nombre, evento, sv, quién de la Lista)]`: ver el docstring del módulo."""
    por_nombre = {}
    for p in padron or []:
        k = _norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', p.get('raw') or p.get('full') or ''))
        if k and p.get('discord_id'):
            por_nombre.setdefault(k, []).append(p)
    out, vistos = [], set()
    for ev in eventos:
        sv = ev.get('sv') or ''
        for n in _nombres(ev):
            k = _norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', n))
            ps = por_nombre.get(k) or []
            if len(k) < 3 or len(ps) != 1 or (k, sv) in vistos:
                continue
            d = str(ps[0]['discord_id'])
            suyos = list(svs_de.get(d) or []) or list(donde.get(d) or [])
            if not suyos or sv in suyos:
                continue
            otros = [x for x in (apodos.get(k) or ()) if x != d and sv in (svs_de.get(x) or donde.get(x) or [])]
            if len(otros) == 1:
                vistos.add((k, sv))
                out.append((n, ev.get('nombre') or '', sv, ps[0].get('full') or ps[0].get('raw') or ''))
    return out


def armar(ahora=None, llaves=None, sin_ganador=None, finales=None, dudas_id=None, permisos=None, completo=None):
    """`(título, líneas)` del informe de la semana que terminó."""
    desde, hasta = semana(ahora)
    llaves = _leer('datos/llaves_t1.json', {}) if llaves is None else llaves
    sin_ganador = (_leer('datos/batallas_sin_ganador.json', {}) or {}).get('batallas') or [] \
        if sin_ganador is None else sin_ganador
    finales = _leer('datos/finales.json', {}) if finales is None else finales
    eventos = [v for v in llaves.values() if isinstance(v, dict) and _dia(v.get('dia')) and desde <= _dia(v['dia']) < hasta]
    con_duda = set()
    for x in sin_ganador:
        p = [y.strip() for y in str(x).split(' · ')]
        if len(p) >= 3:
            con_duda.add((_norm(p[0]), p[1], p[2]))
    por_sv = {}
    for ev in eventos:
        c = por_sv.setdefault(ev.get('sv') or '?', {'ev': 0, 'solos': 0, 'preg': 0, 'cont': 0, 'nopub': 0})
        c['ev'] += 1
        # ⚠️ «SOLO» ES SIN AYUDA: ni una batalla que siga abierta (`batallas_sin_ganador.json`, que sólo guarda lo de
        # hoy) ni una que se haya decidido a mano —la llave guardada la marca «✅ Decidir»—. Sin lo segundo, lo que
        # Dlx ya contestó contaba como leído solo, y la primera corrida dio 100 % en todos los servidores
        a_mano = any('✅ Decidir' in str(b[2]) for r in ev.get('rondas') or [] for b in r.get('b') or [] if len(b) > 2)
        if not a_mano and (_norm(ev.get('nombre')), ev.get('sv'), ev.get('fecha')) not in con_duda:
            c['solos'] += 1
    for f in finales.values():
        if not isinstance(f, dict):
            continue
        t = _dia((f.get('preguntada') or '')[:10])
        if t and desde <= t < hasta + dt.timedelta(days=1):
            c = por_sv.setdefault(f.get('sv') or '?', {'ev': 0, 'solos': 0, 'preg': 0, 'cont': 0, 'nopub': 0})
            # 🔴 `respondidas`, NO `ganador` (17/11/2026): el estado de `bot/finales.py` nunca tuvo ese campo, así que esto
            # decía «0 contestadas» en todos los servidores. Y la que no se pudo publicar —al bot le falta Enviar
            # mensajes en ese canal (`sin_permiso`, sin mensaje)— no es una pregunta: va aparte
            if not f.get('pregunta'):
                c['nopub'] += 1
                continue
            c['preg'] += 1
            c['cont'] += bool(f.get('preguntas')) and len(f.get('respondidas') or {}) >= len(f.get('preguntas') or [])
    titulo = '📊 Cómo leyó el bot las llaves · %s → %s' % (desde.strftime('%d/%m'), hasta.strftime('%d/%m'))
    if not por_sv:
        return titulo, ['Ninguna llave entró esta semana.']
    ls = []
    for sv, c in sorted(por_sv.items(), key=lambda x: -x[1]['ev']):
        pct = (' (%d %%)' % round(100.0 * c['solos'] / c['ev'])) if c['ev'] else ''
        lin = '**%s** · %d evento(s), %d solo(s)%s' % (sv, c['ev'], c['solos'], pct)
        if c['preg']:
            lin += ' · %d final(es) preguntada(s), %d contestada(s)' % (c['preg'], c['cont'])
        if c['nopub']:
            lin += ' · %d sin poder preguntar (al bot le falta permiso en el canal)' % c['nopub']
        ls.append(lin)
    tot = sum(c['ev'] for c in por_sv.values())
    sol = sum(c['solos'] for c in por_sv.values())
    if tot:
        ls.append('**En total** · %d de %d entraron solos (%d %%)' % (sol, tot, round(100.0 * sol / tot)))
    # 📈 LA CUENTA COMPLETA (01/12/2026): la de arriba sólo mira batallas sin ganador, y da de más
    w = completo if completo is not None else next(
        (x for x in tablero(ahora, llaves=llaves, finales=finales)['semanas'] if x['hasta'] == hasta.strftime('%Y-%m-%d')), None)
    if w and w.get('eventos'):
        sin = w['solo'] + w['reglas'] + w['org']
        ls.append('**Con la cuenta completa** · %d de %d entraron sin ayuda (%d %%): %d solos, %d por las reglas del ciclo, '
                  '%d los contestó el organizador · %d necesitaron a alguien · %d tienen una pregunta abierta en ✅ Decidir'
                  % (sin, w['eventos'], round(100.0 * sin / w['eventos']), w['solo'], w['reglas'], w['org'], w['persona'],
                     w['abierta']))
        extra = [t % n for t, n in (('%d recalculado(s)', w.get('recalculados')), ('%d «No cuenta»', w.get('no_cuenta')),
                                    ('%d final(es) pagada(s) sin campeón', w.get('sin_campeon')),
                                    ('%d llave(s) esperando en ✅ Decidir sin sumar', w.get('esperan'))) if n]
        if extra:
            ls.append('   ' + ' · '.join(extra) + ' · el detalle, en el Dashboard (Llaves y fondos)')
    dud, ajenas = (dudas_id, []) if dudas_id is not None else _dudosos_de(eventos)
    if dud:
        ls.append('')
        ls.append('🔎 **Nombres que pueden ser otra persona** (la Lista los junta con alguien que no está en ese servidor):')
        for n, ev, sv, quien in dud[:10]:
            ls.append('• «%s» en %s (%s): la Lista dice %s; en %s hay otra cuenta que se llama así' % (n, ev, sv, quien, sv))
    # ⚠️ «JUGÓ AHÍ Y SU CUENTA DE LA LISTA NO ESTÁ» SOLO NO SE MUESTRA: medido el 12/10/2026, Cronox, Zetryko y Rodas
    # jugaron en DDF y ya no están (se fueron después), y Xclusivo sí está pero `servidores_de.json` lo tenía viejo.
    # Era ruido. La señal fuerte es la de arriba: además hay OTRA cuenta con ese nombre en ese servidor
    falta = permisos if permisos is not None else _permisos()
    if falta:
        ls.append('')
        ls.append('🔑 **Permisos que le faltan al bot** (para pasarle al admin de cada servidor):')
        for sv, qs in sorted(falta.items()):
            ls.append('• **%s**: %s' % (sv, ', '.join(qs)))
    return titulo, ls


#: 🔑 los permisos del servidor que el bot usa, y para qué (12/10/2026, Dlx: «okok»). En FVS y la ACADEMIA faltan dos
#: y fallaban callados en cada corrida: el puesto en el apodo (403 por persona) y contar quién entra por la invitación
PERMISOS = ((1 << 27, 'Gestionar apodos (el puesto en el apodo)'),
            (1 << 5, 'Gestionar servidor (contar quién entra por la invitación)'),
            (1 << 11, 'Enviar mensajes (las preguntas al organizador, el bot en vivo)'),
            (1 << 16, 'Leer el historial (las llaves y los veredictos)'))


def _permisos():
    """`{SV: [lo que falta]}` de los servidores de la Liga, o `None` si no se pudo preguntar (sin token o sin red). Mira
    los roles del bot en cada servidor (los permisos generales, no los de cada canal). ⚠️ `None` y no `{}` desde el
    01/12/2026: el tablero del Dashboard guarda lo último que se supo, y un `{}` por no poder preguntar decía «no falta
    nada» en vez de «no se sabe»."""
    try:
        import requests
        sys.path.insert(0, os.path.join(BASE, 'bot'))
        import avisar
        t = avisar._token()
        if not t:
            return None
        cab = {'Authorization': 'Bot ' + t}
        yo = '1550026808404217926'
        svs = (_leer('datos/servidores.json', {}) or {}).get('servidores') or {}
        out = {}
        for sv, x in svs.items():
            if not isinstance(x, dict) or not x.get('confirmado') or not x.get('guild_id'):
                continue
            g = x['guild_id']
            m = requests.get('https://discord.com/api/v10/guilds/%s/members/%s' % (g, yo), headers=cab, timeout=20)
            rs = requests.get('https://discord.com/api/v10/guilds/%s/roles' % g, headers=cab, timeout=20)
            if m.status_code != 200 or rs.status_code != 200:
                continue
            mios = set(m.json().get('roles') or []) | {g}           # el rol @everyone tiene el ID del servidor
            p = 0
            for r in rs.json():
                if r.get('id') in mios:
                    p |= int(r.get('permissions') or 0)
            if p & 8:                                              # administrador: tiene todo
                continue
            faltan = [q for b, q in PERMISOS if not p & b]
            if faltan:
                out[sv] = faltan
        return out
    except Exception:                                    # noqa: BLE001
        return None


def ajenas(eventos, padron, svs_de, donde):
    """`[(nombre, evento, sv, quién de la Lista)]`: jugó en `sv` y la cuenta que la Lista tiene para él no está en
    `sv`. Para jugar en un servidor hay que estar ahí: o el ID de la Lista está mal, o juega con otra cuenta (el caso
    de «Saiko» en el MULTIVERSE, 12/10/2026)."""
    por_nombre = {}
    for p in padron or []:
        k = _norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', p.get('raw') or p.get('full') or ''))
        if k and p.get('discord_id'):
            por_nombre.setdefault(k, []).append(p)
    out, vistos = [], set()
    for ev in eventos:
        sv = ev.get('sv') or ''
        for n in _nombres(ev):
            k = _norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', n))
            ps = por_nombre.get(k) or []
            if len(k) < 3 or len(ps) != 1 or (k, sv) in vistos:
                continue
            d = str(ps[0]['discord_id'])
            suyos = list(svs_de.get(d) or []) or list(donde.get(d) or [])
            if suyos and sv not in suyos:
                vistos.add((k, sv))
                out.append((n, ev.get('nombre') or '', sv, ps[0].get('full') or ps[0].get('raw') or ''))
    return out


def _dudosos_de(eventos):
    """`(dudosos, ajenas)`: ver `dudosos()` y `ajenas()`. Sin el caché de apodos del ciclo, nada."""
    crudo = _leer('.cache/apodos_discord.json', {}) or {}
    apodos = {}
    for did, ns in (crudo.get('nombres') or {}).items():
        for n in ns or []:
            k = _norm(re.sub('[\U0001F1E6-\U0001F1FF]', '', n))
            if len(k) >= 3:
                apodos.setdefault(k, set()).add(str(did))
    donde = {str(d): list(s or []) for d, s in (crudo.get('servidores') or {}).items()}
    if not apodos:
        return [], []
    padron, svs = _leer('datos/padron.json', []), _leer('datos/servidores_de.json', {})
    # ⚠️ lo que Dlx ya decidió por servidor (`por_servidor` de akas_a_mano.json) no es una duda: «Carlos» en DDF es
    # Carlosss, no el Carlos 🇲🇽 de la Lista
    ps = (_leer('datos/akas_a_mano.json', {}) or {}).get('por_servidor') or {}
    decidido = {(sv, _norm(re.sub('[🇦-🇿]', '', a))) for sv, m in ps.items() for a in (m or {})}

    def _no_decidido(x):
        return (x[2], _norm(re.sub('[🇦-🇿]', '', x[0]))) not in decidido
    dud = [x for x in dudosos(eventos, padron, svs, apodos, donde) if _no_decidido(x)]
    ya = {(x[0], x[2]) for x in dud}
    return dud, [x for x in ajenas(eventos, padron, svs, donde) if (x[0], x[2]) not in ya and _no_decidido(x)]


# ── 📈 EL NÚMERO COMPLETO, POR SEMANA, PARA EL DASHBOARD (01/12/2026) ─────────────────────────────────────────────────
# La revisión de salud de las llaves de la T1 (privado/llaves_t1/salud.md, §4.7): «`salud_lector.py` ya manda cada lunes
# "entraron solas: 66 %", pero sólo mira batallas sin ganador. Sumarle […] nombres que fueron a ✅ Decidir, eventos
# recalculados y duplicados detectados. Y mostrarlo en el Dashboard con la tendencia». La cuenta es la de su §1, «Cómo
# entró cada evento», por lo MÁS PESADO que necesitó, cruzando los archivos de `datos/` (medido: da los mismos 119 solos,
# 25 por reglas y 52 abiertas de la revisión). ⚠️ Lo único que no ve es la rama del lector que todavía no se subió
# (`lectores-hoy`): la revisión contaba como «necesitó una persona» los eventos a los que esa rama les cambia puntos.
# Viaja en `datos/salud_llaves.json`, que el Dashboard lee de GitHub como `semanas.json`: no cuesta KV ni el objeto.

TABLERO = os.path.join(BASE, 'datos', 'salud_llaves.json')
#: cuántas semanas guarda el tablero: la que corre, la que terminó y las 4 de antes (la tendencia) y dos más de contexto
SEMANAS_TABLERO = 8
#: los permisos del bot se le preguntan a Discord a lo sumo una vez por día (dos pedidos por servidor)
PERMISOS_H = 24
#: «cómo entró», de lo más liviano a lo más pesado
CATEGORIAS = ('solo', 'reglas', 'org', 'persona', 'abierta')
#: los tipos de ✅ Decidir que son de llaves (los demás —identidad de /card, ligas, reportes— no)
TIPOS_LLAVE = (('🏆 Evento', 'evento'), ('⚔️ Batalla', 'batalla'), ('👤 Nombre', 'nombre'))


def _nk(s):
    """La clave de un nombre de evento para cruzar archivos: sólo letras y números, en minúsculas."""
    return re.sub(r'[^a-z0-9]', '', str(s or '').lower())


def _por_quien(v):
    """`organizador` · `ciclo` · `persona` (Dlx o Claude): quién decidió una batalla o un nombre."""
    p = str((v or {}).get('por') or '')
    if p.startswith('el organizador') or p.startswith('bot/finales'):
        return 'org'
    if 'ciclo' in p:
        return 'ciclo'
    return 'persona'


def secciones_decidir(grilla):
    """Las filas SIN CONTESTAR de ✅ Decidir que son de llaves: `[(tipo, nombre, sv, fecha, n o None, texto)]`.

    Cada fila cuelga de la sección de su evento («▸  NOMBRE · SV · 30/11 · #737   ·   ver la llave ↗»); `n` es `None`
    cuando la llave todavía no se cargó (espera la respuesta para sumar). Pura."""
    out, sec = [], ('', '', '', None)
    for r in (grilla or [])[5:]:
        r = list(r or []) + [''] * 8
        c0 = str(r[0])
        if c0.startswith('▸'):
            cab = c0.lstrip('▸').strip().split('   ·   ')[0]
            partes = [p.strip() for p in cab.split(' · ')]
            n = None
            if partes and re.fullmatch(r'#\d+', partes[-1]):
                n = int(partes.pop()[1:])
            fe = next((p for p in reversed(partes) if re.fullmatch(r'\d{1,2}/\d{1,2}', p)), '')
            i = partes.index(fe) if fe else len(partes)
            sec = (' · '.join(partes[:max(i - 1, 0)]), partes[i - 1] if fe and i >= 1 else '', fe, n)
            continue
        if not c0.isdigit() or str(r[4]).strip():
            continue
        tipo = next((k for t, k in TIPOS_LLAVE if t in str(r[1])), None)
        if tipo:
            out.append((tipo,) + sec + (str(r[2]),))
    return out


def clasificar(llaves, recalc=None, decisiones=None, grilla=None, resultados=None, duelos=None):
    """`{n: categoría}` de cada evento cargado: `solo` · `reglas` · `org` · `persona` · `abierta`, por lo MÁS PESADO.

    · `abierta`: tiene hoy una fila sin contestar en ✅ Decidir.
    · `persona`: lo recalculó alguien, lo decidieron Dlx o Claude (una batalla, un nombre o el evento), o pagó un duelo
      con «ganador: ✅ Decidir».
    · `org`: el organizador contestó con los botones (`bot/finales.py`).
    · `reglas`: lo cerró el ciclo (R1 a R26, la cuenta de Discord) o pagó con «Final sin campeón» / «Nadie siguió».
    · `solo`: nada de eso. Pura (los archivos se pasan); con `None` se leen de `datos/`."""
    recalc = (_leer('datos/recalculados.json', {}) or {}).get('eventos') or {} if recalc is None else recalc
    decisiones = _leer('datos/decisiones.json', {}) or {} if decisiones is None else decisiones
    grilla = (_leer('datos/t1_decidir.json', {}) or {}).get('grilla') or [] if grilla is None else grilla
    resultados = (_leer('datos/t1_resultados.json', {}) or {}).get('filas') or [] if resultados is None else resultados
    resultados = [r for r in resultados if not (len(r) > 6 and str(r[6]).strip() == 'Ajuste')]   # ✋ sheet/ajustes_mano.py
    duelos = (_leer('datos/t1_1v1.json', {}) or {}).get('filas') or [] if duelos is None else duelos
    evs, clave = {}, {}
    for v in (llaves or {}).values():
        if not isinstance(v, dict) or not str(v.get('n') or '').isdigit():
            continue
        n = int(v['n'])
        evs[n] = set()
        clave[(_nk(v.get('nombre')), v.get('sv'), v.get('fecha'))] = n

    def buscar(texto):
        p = [x.strip() for x in str(texto or '').split(' · ')]
        return clave.get((_nk(p[0]), p[1], p[2])) if len(p) >= 3 else None

    for k in recalc:
        if str(k).isdigit() and int(k) in evs:
            evs[int(k)].add('persona')
    for tipo, _nom, _sv, _fe, n, _t in secciones_decidir(grilla):
        if n in evs:
            evs[n].add('abierta')
    for v in (decisiones.get('batallas') or {}).values():
        if isinstance(v, dict):
            n = buscar(v.get('batalla'))
            if n:
                evs[n].add({'ciclo': 'reglas'}.get(_por_quien(v), _por_quien(v)))
    for k, v in (decisiones.get('quien') or {}).items():
        if isinstance(v, dict):
            n = buscar(k)
            if n:
                evs[n].add({'ciclo': 'reglas'}.get(_por_quien(v), _por_quien(v)))
    for k in (decisiones.get('eventos') or {}):
        n = buscar(k)
        if n:
            evs[n].add('persona')
    for r in resultados:
        r = list(r or [])
        if len(r) > 10 and str(r[0]).isdigit() and int(r[0]) in evs:
            if 'Final sin campeón' in str(r[10]) or 'Nadie siguió' in str(r[10]):
                evs[int(r[0])].add('reglas')
    for r in duelos:
        r = list(r or [])
        if len(r) > 8 and str(r[0]).isdigit() and int(r[0]) in evs and 'Decidir' in str(r[8]):
            evs[int(r[0])].add('persona')
    peso = {c: i for i, c in enumerate(CATEGORIAS)}
    return {n: max(fs, key=peso.get) if fs else 'solo' for n, fs in evs.items()}


def _dia_ddmm(fe, ahora):
    """«30/11» -> la fecha a mediodía ET, en el año que la deja más cerca de `ahora` (y nunca más de un día adelante)."""
    m = re.match(r'\s*(\d{1,2})/(\d{1,2})', str(fe or ''))
    if not m:
        return None
    a = ahora.astimezone(ET)
    for y in (a.year, a.year - 1):
        try:
            d = dt.datetime(y, int(m.group(2)), int(m.group(1)), 12, tzinfo=ET)
        except ValueError:
            return None
        if d <= a + dt.timedelta(days=1):
            return d
    return None


def tablero(ahora=None, llaves=None, cat=None, recalc=None, decisiones=None, grilla=None, resultados=None,
            finales=None, semanas=SEMANAS_TABLERO):
    """El tablero del Dashboard: `{semanas: [...], ahora: {...}}`, sin la hora ni los permisos (los pone `guardar`).
    Cada semana (lunes 11 AM a lunes 11 AM ET, la misma del informe de Logs) por el día en que se jugó cada evento.
    Pura si se le pasa todo."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    llaves = _leer('datos/llaves_t1.json', {}) if llaves is None else llaves
    recalc = (_leer('datos/recalculados.json', {}) or {}).get('eventos') or {} if recalc is None else recalc
    decisiones = _leer('datos/decisiones.json', {}) or {} if decisiones is None else decisiones
    grilla = (_leer('datos/t1_decidir.json', {}) or {}).get('grilla') or [] if grilla is None else grilla
    resultados = (_leer('datos/t1_resultados.json', {}) or {}).get('filas') or [] if resultados is None else resultados
    resultados = [r for r in resultados if not (len(r) > 6 and str(r[6]).strip() == 'Ajuste')]   # ✋ sheet/ajustes_mano.py
    finales = _leer('datos/finales.json', {}) if finales is None else finales
    cat = clasificar(llaves, recalc, decisiones, grilla, resultados) if cat is None else cat
    # la semana que corre (abierta) y las anteriores, de la más vieja a la más nueva
    _d, h0 = semana(ahora)
    cortes = [(h0 + dt.timedelta(days=7 * (i - semanas + 2)) - dt.timedelta(days=7),
               h0 + dt.timedelta(days=7 * (i - semanas + 2))) for i in range(semanas)]

    def cual(t):
        for i, (d, h) in enumerate(cortes):
            if t and d <= t < h:
                return i
        return None

    def vacia(d, h):
        return {'desde': d.strftime('%Y-%m-%d'), 'hasta': h.strftime('%Y-%m-%d'), 'en_curso': h > ahora,
                'eventos': 0, **{c: 0 for c in CATEGORIAS}, 'recalculados': 0, 'no_cuenta': 0, 'sin_campeon': 0,
                'decidir': {'evento': 0, 'batalla': 0, 'nombre': 0}, 'esperan': 0, 'esperan_campeon': 0,
                'finales': {'preg': 0, 'cont': 0, 'nopub': 0}, 'sv': {}}
    ws = [vacia(d, h) for d, h in cortes]

    def sv_de(w, sv):
        return w['sv'].setdefault(sv or '?', {'eventos': 0, **{c: 0 for c in CATEGORIAS}, 'nopub': 0})

    sin_campeon = {int(r[0]) for r in resultados if len(r) > 10 and str(r[0]).isdigit()
                   and 'Final sin campeón' in str(r[10])}
    for v in llaves.values():
        if not isinstance(v, dict) or not str(v.get('n') or '').isdigit():
            continue
        i = cual(_dia(v.get('dia')))
        if i is None:
            continue
        n, w = int(v['n']), ws[i]
        c = cat.get(n, 'solo')
        w['eventos'] += 1
        w[c] += 1
        s = sv_de(w, v.get('sv'))
        s['eventos'] += 1
        s[c] += 1
        w['recalculados'] += str(n) in recalc
        w['sin_campeon'] += n in sin_campeon
    # 🔁 lo que entró nuevo al recalcular (`nuevo:<nombre>|<sv>|<fecha>`) también es un recálculo de esa semana
    for k, r in recalc.items():
        if not str(k).isdigit() and isinstance(r, dict):
            i = cual(_dia_ddmm(r.get('fecha'), ahora))
            if i is not None:
                ws[i]['recalculados'] += 1
    for k, v in (decisiones.get('eventos') or {}).items():
        if (v or {}).get('decision') == 'no cuenta':
            i = cual(_dia_ddmm(str(k).split(' · ')[-1], ahora))
            if i is not None:
                ws[i]['no_cuenta'] += 1
    esperan = {}
    tot = {'evento': 0, 'batalla': 0, 'nombre': 0}
    duplicados = 0
    for tipo, nom, sv, fe, n, texto in secciones_decidir(grilla):
        tot[tipo] += 1
        duplicados += tipo == 'evento' and 'tiene las mismas batallas' in texto
        i = cual(_dia_ddmm(fe, ahora))
        if i is not None:
            ws[i]['decidir'][tipo] += 1
        if n is None and fe:
            e = esperan.setdefault((nom, sv, fe), [i, False])
            e[1] = e[1] or (tipo == 'evento' and 'no dice quién ganó' in texto)
    for (_nom, _sv, _fe), (i, campeon) in esperan.items():
        if i is not None:
            ws[i]['esperan'] += 1
            ws[i]['esperan_campeon'] += campeon
    for f in (finales or {}).values():
        if not isinstance(f, dict):
            continue
        i = cual(_dia((f.get('preguntada') or '')[:10]))
        if i is None:
            continue
        w = ws[i]
        if not f.get('pregunta'):
            w['finales']['nopub'] += 1
            sv_de(w, f.get('sv'))['nopub'] += 1
            continue
        w['finales']['preg'] += 1
        w['finales']['cont'] += bool(f.get('preguntas')) and len(f.get('respondidas') or {}) >= len(f.get('preguntas') or [])
    return {'semanas': ws,
            'ahora': {'decidir': tot, 'esperan': len(esperan),
                      'esperan_campeon': sum(1 for x in esperan.values() if x[1]), 'duplicados': duplicados}}


def guardar_tablero(ahora=None, permisos=None, ruta=None, t=None):
    """Escribe `datos/salud_llaves.json` SÓLO si cambió algo más que la hora: el ciclo lo llama en cada vuelta y no
    tiene que commitear lo mismo cada media hora. Los permisos del bot se preguntan a lo sumo cada `PERMISOS_H` horas,
    y si no se pudo preguntar se queda lo último que se supo. Devuelve si escribió."""
    ahora = ahora or dt.datetime.now(dt.timezone.utc)
    ruta = ruta or TABLERO
    try:
        with io.open(ruta, encoding='utf-8') as f:
            viejo = json.load(f) or {}
    except (OSError, ValueError):
        viejo = {}
    t = tablero(ahora) if t is None else t
    perm, perm_t = viejo.get('permisos'), viejo.get('permisos_cuando') or ''
    try:
        vieja = dt.datetime.fromisoformat(perm_t.replace('Z', '+00:00')) if perm_t else None
    except ValueError:
        vieja = None
    if permisos is None and (vieja is None or (ahora - vieja).total_seconds() > PERMISOS_H * 3600):
        permisos = _permisos()
    if permisos is not None:
        perm, perm_t = permisos, ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    nuevo = {'_leeme': 'El número semanal de cómo entran las llaves, para el Dashboard (Llaves y fondos). Lo escribe '
                       'bot/salud_lector.py --tablero en cada vuelta del ciclo, sólo si cambió. Las categorías son las '
                       'de la revisión de salud de las llaves del 01/12/2026 (§1): solo · reglas · org (el organizador con los botones) · '
                       'persona · abierta (una pregunta en ✅ Decidir hoy), por lo más pesado que necesitó cada evento.',
             **t, 'permisos': perm or {}, 'permisos_cuando': perm_t}
    # ⚠️ la hora de los permisos sí cuenta: si no se guardara, pasadas las 24 h se le volvería a preguntar a Discord en
    # cada vuelta. Es una escritura por día
    if {k: v for k, v in viejo.items() if k != 'cuando'} == nuevo:
        return False
    nuevo['cuando'] = ahora.strftime('%Y-%m-%dT%H:%M:%SZ')
    with io.open(ruta, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(nuevo, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    return True


def publicar(ahora=None):
    """Lo manda una vez por semana: el lunes desde las 11 AM ET. Devuelve si mandó."""
    desde, hasta = semana(ahora)
    est = _leer('datos/salud_lector.json', {}) or {}
    if est.get('semana') == hasta.strftime('%Y-%m-%d'):
        return False
    sys.path.insert(0, os.path.join(BASE, 'bot'))
    import avisar
    titulo, ls = armar(ahora)
    if not avisar.mandar(titulo, ls, canal=avisar.CANAL):
        print('   ⚠️ el informe del lector no salió: se reintenta en la próxima')
        return False
    with io.open(ESTADO, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'_leeme': 'La última semana que bot/salud_lector.py mandó al canal de Logs (una por semana).',
                   'semana': hasta.strftime('%Y-%m-%d')}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('   📊 mandé cómo leyó el bot las llaves de la semana')
    return True


def _self_check():
    malos = []
    ahora = dt.datetime(2026, 10, 12, 16, 0, tzinfo=dt.timezone.utc)   # lunes 12, 12 PM ET
    d, h = semana(ahora)
    if (d.strftime('%d/%m %H'), h.strftime('%d/%m %H')) != ('05/10 11', '12/10 11'):
        malos.append('la semana: %s → %s' % (d, h))
    d2, h2 = semana(dt.datetime(2026, 10, 12, 13, 0, tzinfo=dt.timezone.utc))   # lunes 9 AM ET: la anterior
    if h2.strftime('%d/%m') != '05/10':
        malos.append('el lunes antes de las 11 todavía es la semana anterior')
    llaves = {'1': {'sv': 'FFA', 'dia': '2026-10-06', 'nombre': 'A', 'fecha': '06/10', 'rondas': []},
              '2': {'sv': 'FFA', 'dia': '2026-10-07', 'nombre': 'B', 'fecha': '07/10', 'rondas': []},
              '3': {'sv': 'FVS', 'dia': '2026-10-08', 'nombre': 'C', 'fecha': '08/10', 'rondas': []},
              '4': {'sv': 'FFA', 'dia': '2026-09-28', 'nombre': 'viejo', 'fecha': '28/09', 'rondas': []}}
    fin = {'a': {'sv': 'FFA', 'preguntada': '2026-10-06 9:00 PM ET', 'pregunta': '9', 'preguntas': [{}, {}],
                 'respondidas': {'0': 'X', '1': 'Y'}},
           'b': {'sv': 'FFA', 'preguntada': '2026-10-07 9:00 PM ET', 'pregunta': '8', 'preguntas': [{}, {}],
                 'respondidas': {'0': 'X'}},
           'c': {'sv': 'FVS', 'preguntada': '2026-10-08 9:00 PM ET', 'pregunta': '', 'preguntas': [{}],
                 'respondidas': {}, 'sin_permiso': True}}
    t, ls = armar(ahora, llaves, ['B · FFA · 07/10 · cuartos · x 🆚 y'], fin, [], {}, completo={})
    todo = '\n'.join(ls)
    if '2 final(es) preguntada(s), 1 contestada(s)' not in todo or '1 sin poder preguntar' not in todo:
        malos.append('las finales: contestada = todas sus preguntas respondidas, y la que no se publicó aparte:\n' + todo)
    if '**FFA** · 2 evento(s), 1 solo(s) (50 %)' not in todo or '**FVS** · 1 evento(s), 1 solo(s) (100 %)' not in todo:
        malos.append('los números por servidor:\n' + todo)
    if '2 de 3' not in todo:
        malos.append('el total')
    ev = [{'sv': 'FVS', 'nombre': 'FVS UNDER', 'rondas': [{'b': [[['Astral', 'Drexx'], 'Drexx', '']]}]}]
    pad = [{'raw': 'Astral', 'full': 'Astral 🇲🇽', 'discord_id': '916'}, {'raw': 'Drexx', 'full': 'Drexx 🇵🇪', 'discord_id': '115'}]
    svs = {'916': ['DRA'], '115': ['DRA', 'FVS'], '138': ['FVS']}
    dd = dudosos(ev, pad, svs, {'astral': {'916', '138'}, 'drexx': {'115'}}, {})
    if [x[0] for x in dd] != ['Astral']:
        malos.append('el nombre que puede ser otra persona: %s' % dd)
    if [x[0] for x in ajenas(ev, pad, svs, {})] != ['Astral']:
        malos.append('la cuenta de la Lista que no está en el servidor donde jugó')
    if dudosos(ev, pad, svs, {'astral': {'916'}}, {}):
        malos.append('sin otra cuenta en ese servidor no es una alerta')
    malos += _self_check_tablero(ahora)
    for m in malos:
        print('   ❌ %s' % m)
    print('   %s el informe semanal del lector' % ('❌' if malos else '✅'))
    return bool(malos)


def _self_check_tablero(ahora):
    """📈 La cuenta completa y el tablero del Dashboard, con archivos de mentira."""
    import tempfile
    malos = []
    grilla = [[''] * 8] * 5 + [
        ['▸  A · FFA · 06/10 · #1   ·   ver la llave ↗'] + [''] * 7,
        ['1', '⚔️ Batalla', '¿Quién ganó?', '', '', '', '', ''],
        ['2', '👤 Nombre', '¿Quién es X?', '', 'Es Y', '', '', ''],                   # contestada: no cuenta
        ['▸  (sin titulo) · LKR · 08/10   ·   ver la llave ↗'] + [''] * 7,
        ['3', '🏆 Evento', 'Esta llave no dice quién ganó y lleva más de 12 h', '', '', '', '', ''],
        ['4', '🪪 Identidad', '¿De quién es esta cuenta?', '', '', '', '', ''],          # no es de llaves
    ]
    sec = secciones_decidir(grilla)
    if [(x[0], x[2], x[3], x[4]) for x in sec] != [('batalla', 'FFA', '06/10', 1), ('evento', 'LKR', '08/10', None)]:
        malos.append('las filas abiertas de ✅ Decidir, con su evento: %s' % sec)
    ll = {str(n): {'n': n, 'nombre': nom, 'sv': sv, 'fecha': fe, 'dia': '2026-10-%s' % fe[:2]}
          for n, nom, sv, fe in ((1, 'A', 'FFA', '06/10'), (2, 'B', 'FFA', '07/10'), (3, 'C', 'DDF', '07/10'),
                                 (4, 'D', 'DDF', '08/10'), (5, 'E', 'FFA', '09/10'), (6, 'F', 'FFA', '09/10'))}
    dec = {'batallas': {'x': {'batalla': 'B · FFA · 07/10 · final · a 🆚 b', 'por': 'el organizador (botones)'},
                        'y': {'batalla': 'C · DDF · 07/10 · cuartos · a 🆚 b', 'por': 'el ciclo (R22)'},
                        'z': {'batalla': 'E · FFA · 09/10 · cuartos · a 🆚 b', 'por': 'el ciclo (R22)'}},
           'quien': {'E · FFA · 09/10 · x': {'es': 'X', 'por': 'Dlx (✅ Decidir)'}},
           'eventos': {'G · FFA · 08/10': {'decision': 'no cuenta'}}}
    res = [['6', '09/10', 'FFA', '', 'a', '', 'Campeón', '1', '', '1', 'Final sin campeón ']]
    cat = clasificar(ll, {'4': {}}, dec, grilla, res, [])
    if cat != {1: 'abierta', 2: 'org', 3: 'reglas', 4: 'persona', 5: 'persona', 6: 'reglas'}:
        malos.append('cómo entró cada evento, por lo más pesado: %s' % cat)
    t = tablero(ahora, ll, cat, {'4': {}, 'nuevo:H|FFA|09/10': {'fecha': '09/10'}}, dec, grilla, res, {}, semanas=3)
    w = next((x for x in t['semanas'] if x['desde'] == '2026-10-05'), None)
    if not w or (w['eventos'], w['solo'], w['reglas'], w['org'], w['persona'], w['abierta']) != (6, 0, 2, 1, 2, 1):
        malos.append('la semana del 05/10: %s' % w)
    elif (w['recalculados'], w['no_cuenta'], w['sin_campeon'], w['esperan'], w['esperan_campeon']) != (2, 1, 1, 1, 1) \
            or w['decidir'] != {'evento': 1, 'batalla': 1, 'nombre': 0} or w['sv']['FFA']['eventos'] != 4:
        malos.append('recálculos, «No cuenta», sin campeón, lo que espera y ✅ Decidir de la semana: %s' % w)
    if [x['en_curso'] for x in t['semanas']] != [False, False, True]:
        malos.append('la semana que corre se marca: %s' % [x['en_curso'] for x in t['semanas']])
    ls = armar(ahora, ll, [], {}, [], {}, completo=w)[1] if w else []
    if not any('**Con la cuenta completa** · 3 de 6 entraron sin ayuda (50 %)' in x for x in ls):
        malos.append('la línea de la cuenta completa en Logs: %s' % ls)
    # se escribe sólo si cambió algo más que la hora, y los permisos que no se pudieron preguntar no se pisan
    r = os.path.join(tempfile.mkdtemp(), 's.json')
    a = guardar_tablero(ahora, {'LKR': ['Enviar mensajes']}, r, t)
    b = guardar_tablero(ahora + dt.timedelta(hours=1), None, r, t)
    with io.open(r, encoding='utf-8') as f:
        g = json.load(f)
    if not a or b or g.get('permisos') != {'LKR': ['Enviar mensajes']}:
        malos.append('el tablero se escribe una vez y conserva los permisos: %s %s %s' % (a, b, g.get('permisos')))
    return malos


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 1 if _self_check() else 0
    if '--tablero' in sys.argv:
        print('   📈 el número de las llaves, para el Dashboard: %s'
              % ('actualizado' if guardar_tablero() else 'igual que antes'))
        return 0
    if '--publicar' in sys.argv:
        publicar()
        return 0
    t, ls = armar()
    print(t)
    print('\n'.join(ls))
    return 0


if __name__ == '__main__':
    sys.exit(main())
