# -*- coding: utf-8 -*-
"""✋ «A MANO»: lo que Dlx pide desde el Dashboard y vive en datos/, aplicado por el ciclo.

    python bot/a_mano.py              qué haría con lo que espera, sin escribir nada
    python bot/a_mano.py --aplicar    lo aplica y le dice al objeto cómo le fue (paso 2d, trabajo `escuchar`)
    python bot/a_mano.py --auto       el self-check, sin red ni archivos de verdad

Dlx, 01/12/2026: *«no quiero commitear… hacer todo eso de action github que es cada 30 m, para agregar un par de
cosas… algo que añadamos manualmente cosas nuevas sin la necesidad de activar todo ese sistema»*. Eligió la A: un
panel «A mano» en el Dashboard, sólo suyo. Lo del objeto (los Puntos de Tienda) se aplica al toque, allá
(`duenoAMano()` en bot/avisos.js). Lo de acá espera en el objeto (`/avisos/a-mano-ciclo`) y lo toma esta vuelta:

    insignia    una del catálogo (`insignias.CATALOGO`)  -> datos/insignias_a_mano.json, que lee bot/insignias.py
    pais        el país y la bandera en la Lista          -> `lista_raperos.poner_pais()`
    renombrar   el nombre visible en la Lista             -> `lista_raperos.renombrar()` + el alias viejo -> nuevo
    mes         un ganador más de un premio cerrado       -> `tambien`, `nom` y `premio` de datos/mes_awards.json
    puntos      sumar o restar Puntos de Temporada        -> una fila «Ajuste» de ese evento en datos/t1_resultados.json
    aka         ✏️ un cambio de AKA COMPRADO en la Tienda (no lo pide Dlx: lo mete `pedirAka()` de bot/tienda.js en la
                misma cola) -> se vuelve a revisar el nombre (`bot/filtro_nombres.validar()`), y como `renombrar`: la
                Lista y el alias viejo -> nuevo; además, el nombre del apodo de DRA. Si no pasa, error con el motivo,
                y el objeto le devuelve los Puntos solo (`akaCerrar()`)

Y avisa cómo le fue (`/avisos/a-mano-estados`): aplicado, o error con el motivo en palabras. De paso manda lo que existe
para elegir —las insignias, los países, los premios cerrados y los eventos—, que el objeto usa para validar.

✋ LOS PUNTOS DE TEMPORADA (Dlx, 01/12/2026, «haz todos»): la auditoría de las pandillas encontró gente a la que le deben
puntos que una relectura no arregla —llaves viejas sin la final—, como GHV +312 en la #593. Van como una fila más de ese
evento con la `Posición` «Ajuste» (`sheet/ajustes_mano.py`): la Temporada la suma como puntos y nada más —ni un evento
jugado, ni podio, ni duelo, ni el Competitivo—, y sobrevive a que el evento se vuelva a leer o a recalcular
(`resultados.reescribir()`). Se ve en las vitrinas en la vuelta siguiente (`rankings.py` corre antes que este paso).

⚠️ CADA UNO SE APLICA UNA VEZ. Lo hecho queda en datos/a_mano.json (lo commitea `guardar.sh`): si el aviso al objeto
falla, la vuelta siguiente lo recibe otra vez, no lo vuelve a aplicar y repite el aviso. Y cada acción además se fija si
ya está —el país que ya tiene, el nombre que ya cambió, el ganador que ya está—: un runner que murió entre escribir la
Lista y commitear esto no aplica dos veces.

⚠️ CORRE EN `escuchar` Y SÓLO AHÍ: escribe la Lista, que es de ese trabajo (CLAUDE.md, «escribirlas es del ciclo»), y
va después de ✅ Decidir y antes de `construir_akas.py`, así un alias de un renombre entra en esta misma vuelta. Las
insignias y los MES AWARDS se ven en la página una vuelta después (sus pasos corren antes en el ciclo).

⚠️ RENOMBRAR CAMBIA LA CLAVE de esa persona (la de su perfil, `#/r/<clave>`). Lo suyo la sigue solo por `canon()`
—Most Wanted, rango, insignias, TAGs, ELO—, y por eso se escribe el alias: con él commiteado antes de la próxima vuelta,
la vitrina no ve «encogería». Los premios de los MES AWARDS y `inscritos_hist.json` NO se tocan (su id es el nombre).
"""
import contextlib
import datetime as dt
import io
import json
import os
import re
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)
try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except AttributeError:
    pass

WORKER = 'https://liga-global-bot.liga-global-ul.workers.dev'
DATOS = os.path.join(BASE, 'datos')
HECHOS = 'a_mano.json'
INSIGNIAS = 'insignias_a_mano.json'
AKAS = 'akas_a_mano.json'
MES = 'mes_awards.json'
PADRON = 'padron.json'
#: ✏️ las listas de alias (`pares`: [alias, nombre]) que cuentan como «ese nombre ya es de alguien» para un cambio de AKA
AKAS_TODOS = ('akas.json', AKAS)
#: DRA: ahí se cambia el apodo del que compró su AKA (`/apodo` toma el nombre de ese apodo, `sincronizar_puesto.nombre_de()`)
GUILD_DRA = '841017460341604382'
API = 'https://discord.com/api/v10'
#: cuántos hechos se guardan (los más nuevos): alcanza y sobra para que un aviso perdido se repita
GUARDA = 400
#: los premios de servidor a los que se les suma un ganador (los mismos que `A_MANO_CATS_MES` de bot/avisos.js)
CATS_MES = ('rapero', 'revelacion', 'staff')
#: cuántos meses cerrados se ofrecen en el Dashboard
MESES_OFRECE = 6
#: el tope de los Puntos de Temporada a mano, para arriba y para abajo (el mismo `A_MANO_PUNTOS_MAX` de bot/avisos.js)
PUNTOS_MAX = 20000
#: cuántos eventos se ofrecen en el Dashboard (los más nuevos)
EVENTOS_OFRECE = 400
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]')


def _et(t=None):
    import zoneinfo
    return (t or dt.datetime.now(dt.timezone.utc)).astimezone(zoneinfo.ZoneInfo('America/New_York'))


def _fecha_et(t=None):
    """`01/12/2026 3:12 PM ET`."""
    x = _et(t)
    return x.strftime('%d/%m/%Y ') + x.strftime('%I:%M %p').lstrip('0') + ' ET'


def _iso(t):
    return t.astimezone(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def limpio(s):
    """El nombre sin bandera ni `❓` (como `construir_padron.limpio()`)."""
    return _BANDERA.sub('', str(s or '')).replace('❓', '').strip()


def bandera(cc):
    """`'ve'` -> 🇻🇪 (como `lista_raperos._bandera()`)."""
    cc = str(cc or '').lower()
    return chr(0x1F1E6 + ord(cc[0]) - 97) + chr(0x1F1E6 + ord(cc[1]) - 97) if re.match(r'^[a-z]{2}$', cc) else ''


def _norm(s):
    import unicodedata
    s = unicodedata.normalize('NFKD', limpio(s)).lower()
    return ''.join(c for c in s if c.isalnum())


def _leer(datos, nombre, defecto):
    try:
        with io.open(os.path.join(datos, nombre), encoding='utf-8') as f:
            x = json.load(f)
        return x if x is not None else defecto
    except (OSError, ValueError):
        return defecto


def _escribir(datos, nombre, x, indent=1):
    p = os.path.join(datos, nombre)
    tmp = p + '.tmp'
    with io.open(tmp, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(x, f, ensure_ascii=False, indent=indent)
        f.write('\n')
    os.replace(tmp, p)


# ── la Lista ──────────────────────────────────────────────────────────────────────────────────────────────────────
def _motivo_de(r):
    """Lo que `lista_raperos` imprimió al negarse, en palabras: su última línea con ⚠️."""
    for linea in reversed((r or '').splitlines()):
        if '⚠️' in linea:
            return linea.replace('⚠️', '').strip()[:200]
    return ''


class ListaReal:
    """La Lista de verdad, por `sheet/lista_raperos.py` (que en GitHub escribe datos/t1_lista.json: `espejo_t1`).
    Con `aplicar` falso sólo dice qué haría."""

    def __init__(self, aplicar):
        self.aplicar = aplicar

    def _filas(self, nombre):
        import lista_raperos as LR
        v = LR.leer()
        _i, col = LR.mapa(v)
        return LR.filas_de(v, nombre), col

    def pais_de(self, nombre):
        """`(código del país, la bandera pegada al nombre)` de esa fila; `None` si no está una sola vez. Las dos cosas:
        el 01/12/2026 Makmah tenía `ve` en País y «Makmah 🇦🇷» de nombre, y mirar sólo el código lo daba por bueno."""
        import lista_raperos as LR
        fs, col = self._filas(nombre)
        if len(fs) != 1:
            return None
        return (LR._celda(fs[0][1], col.get('País')).lower(), ''.join(_BANDERA.findall(LR._celda(fs[0][1], col.get('Rapero')))))

    def existe(self, nombre):
        return len(self._filas(nombre)[0]) == 1

    def _llamar(self, f, *a):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            ok = f(*a, aplicar=self.aplicar)
        print(out.getvalue().rstrip())
        return bool(ok), _motivo_de(out.getvalue())

    def pais(self, nombre, cc, motivo):
        import lista_raperos as LR
        return self._llamar(LR.poner_pais, nombre, cc, motivo)

    def renombrar(self, viejo, nuevo, motivo):
        import lista_raperos as LR
        return self._llamar(LR.renombrar, viejo, nuevo, motivo)

    def paises(self):
        """`{cc: nombre}` de lo que la Lista ya escribe (País y Bandera de cada fila)."""
        import lista_raperos as LR
        v = LR.leer()
        i, col = LR.mapa(v)
        out = {}
        for f in v[i + 1:]:
            cc, n = LR._celda(f, col.get('País')).lower(), LR._celda(f, col.get('Bandera'))
            if re.match(r'^[a-z]{2}$', cc) and n and n != '❓':
                out.setdefault(cc, n)
        return out


class Ctx:
    """Con qué se aplica: la carpeta de datos/, la Lista, cómo se arma la fila de un nominado y la hora. El
    self-check pone las suyas."""

    def __init__(self, aplicar, datos=DATOS, lista=None, fila_mes=None, clave=None, ahora=None, insignias=None, paga=None,
                 base=BASE, famoso=None, nick=None):
        self.aplicar, self.datos = aplicar, datos
        #: la raíz de donde `espejo_t1` lee y escribe `datos/t1_resultados.json` (el self-check pone la suya)
        self.base = base
        self.lista = lista or ListaReal(aplicar)
        self.fila_mes = fila_mes or _fila_mes_real
        self.clave = clave or _norm
        self.ahora = ahora or dt.datetime.now(dt.timezone.utc)
        self._insignias = insignias
        self.paga = paga or _paga_real
        self._padron = None
        #: ✏️ el cambio de AKA: si es de un famoso (`famosos.es_famoso`) y cómo se cambia el apodo de DRA (`_nick_dra`)
        self._famoso = famoso
        self.nick = nick or (lambda did, nuevo: _nick_dra(did, nuevo, self.aplicar))

    def famoso(self, n):
        if self._famoso is None:
            import famosos as FA
            self._famoso = FA.es_famoso
        return self._famoso(n)

    def ocupados(self):
        """✏️ `{clave: clave del dueño}`: los nombres de la Lista (el padrón) y los alias de `akas.json` y `akas_a_mano.json`.
        Con la clave de `comun/claves.clave()`, la misma del objeto (`claveAka()` de bot/tienda.js)."""
        from comun.claves import clave as CL
        out = {}
        for p in _leer(self.datos, PADRON, []) or []:
            if p.get('raw'):
                k = CL(p['raw'])
                out.setdefault(k, k)
        for nom in AKAS_TODOS:
            for par in (_leer(self.datos, nom, {}) or {}).get('pares') or []:
                if isinstance(par, list) and len(par) >= 2 and par[0] and par[1]:
                    out.setdefault(CL(par[0]), CL(par[1]))
        return out

    def insignias(self):
        if self._insignias is None:
            import insignias as INS
            self._insignias = list(INS.IDS)
        return self._insignias

    def nombre(self, did, n=''):
        """El nombre de la Lista de esa cuenta (el padrón, por su Discord ID); si no está, el que mandó el objeto."""
        if self._padron is None:
            self._padron = _leer(self.datos, PADRON, []) or []
        for p in self._padron:
            if str(p.get('discord_id') or '') == str(did) and p.get('raw'):
                return p['raw']
        return limpio(n)


def _fila_mes_real(mes, sv, cat, quien):
    """La fila de nominado de alguien que no estaba nominado: sus números del mes en ese servidor, como los arma
    `mes_awards.numeros_sv()` (de la Revelación, si no debutó ahí, los del Rapero). Sin números, en cero."""
    if cat == 'staff':
        return {'op': quien, 'n': quien, 'q': quien, 'quien': [quien], 'd': 'agregado a mano'}
    try:
        import mes_awards as MA
        datos = MA._datos()
        clave = datos[6]
        ns = MA.numeros_sv(mes, sv, *datos[:7])
        k = clave(quien)
        for c in (cat, 'rapero'):
            f = next((y for y in ns.get(c) or [] if clave(y.get('op')) == k), None)
            if f:
                return {'op': f['op'], 'n': f.get('n') or f['op'], 'pts': f.get('pts', 0), 'oro': f.get('oro', 0), 'ev': f.get('ev', 0)}
    except Exception as e:                               # noqa: BLE001
        print('      ⚠️ sin los números del mes de %s (%s): va en cero' % (quien, str(e)[:80]))
    return {'op': quien, 'n': quien, 'pts': 0, 'oro': 0, 'ev': 0}


def _paga_real(cat, mes):
    import mes_awards as MA
    return MA._paga(cat, True, mes)


# ── cada acción: ('aplicado' | 'error', motivo) ─────────────────────────────────────────────────────────────────────
def insignia(p, ctx):
    d = p['datos']
    iid = d.get('insignia')
    if iid not in ctx.insignias():
        return 'error', 'esa insignia no está en el catálogo'
    quien = ctx.nombre(d.get('id'), d.get('n'))
    if not quien:
        return 'error', 'no encontré a esa persona en la Lista'
    reg = _leer(ctx.datos, INSIGNIAS, {}) or {}
    dadas = reg.setdefault('dadas', [])
    if any(x.get('id') == p['id'] for x in dadas):
        return 'aplicado', ''
    print('      🎖️ %s → %s (%s)' % (iid, quien, d.get('motivo')))
    if ctx.aplicar:
        reg.setdefault('_leeme', 'Las insignias que Dlx dio a mano desde el Dashboard («A mano», bot/a_mano.py). Las suma '
                                 'bot/insignias.py a datos/insignias.json con la fecha de `t`, y quedan para siempre.')
        dadas.append({'id': p['id'], 'quien': quien, 'insignia': iid, 'motivo': d.get('motivo', ''), 't': _iso(ctx.ahora)})
        _escribir(ctx.datos, INSIGNIAS, {'_leeme': reg['_leeme'], 'dadas': dadas})
    return 'aplicado', ''


def pais(p, ctx):
    d = p['datos']
    cc = str(d.get('cc') or '').lower()
    quien = ctx.nombre(d.get('id'), d.get('n'))
    hoy = ctx.lista.pais_de(quien)
    if hoy is None:
        return 'error', 'no encontré a «%s» una sola vez en la Lista' % quien
    # ya está si el código Y la bandera del nombre son ése; si sólo el código, se reescribe y el nombre toma la suya
    if hoy == (cc, bandera(cc)):
        return 'aplicado', ''
    ok, motivo = ctx.lista.pais(quien, cc, 'A mano, %s: %s' % (_fecha_et(ctx.ahora), d.get('motivo', '')))
    return ('aplicado', '') if ok else ('error', motivo or 'no se pudo cambiar el país en la Lista')


def renombrar(p, ctx):
    d = p['datos']
    nuevo = limpio(d.get('nuevo'))
    viejo = ctx.nombre(d.get('id'), d.get('n'))
    if len(nuevo) < 2:
        return 'error', 'el nombre nuevo está vacío'
    ya = ctx.lista.existe(nuevo) and not ctx.lista.existe(viejo)
    if not ya:
        ok, motivo = ctx.lista.renombrar(viejo, nuevo, 'A mano, %s: %s' % (_fecha_et(ctx.ahora), d.get('motivo', '')))
        if not ok:
            return 'error', motivo or 'no se pudo renombrar en la Lista'
    _alias(ctx, viejo, nuevo)
    return 'aplicado', ''


def _alias(ctx, viejo, nuevo):
    """🪪 el nombre viejo, alias del nuevo: las llaves que lo escriban caen en la persona, y la vitrina no «encoge»."""
    if ctx.clave(viejo) != ctx.clave(nuevo):
        ak = _leer(ctx.datos, AKAS, {}) or {}
        pares = ak.setdefault('pares', [])
        nc = {frozenset((ctx.clave(a), ctx.clave(b))) for a, b, *_r in ak.get('no_confundir') or []}
        par = frozenset((ctx.clave(viejo), ctx.clave(nuevo)))
        if par in nc:
            print('      ⚠️ «%s» y «%s» están en NO CONFUNDIR: no escribo el alias' % (viejo, nuevo))
            return
        # 🔄 EL NOMBRE NUEVO PODÍA SER ALIAS DEL VIEJO (25/12/2026): Mito compró llamarse Lizeninn, que ya era alias suyo. Con las
        # dos filas el mapa es un círculo y la persona queda partida en dos. Se va la fila al revés, y los demás alias del nombre
        # viejo pasan al nuevo.
        k_v, k_n = ctx.clave(viejo), ctx.clave(nuevo)
        nuevos = [x for x in pares if not (ctx.clave(x[0]) == k_n and ctx.clave(x[1]) == k_v)]
        nuevos = [[x[0], nuevo] + list(x[2:]) if ctx.clave(x[1]) == k_v and ctx.clave(x[0]) != k_v else x for x in nuevos]
        if not any(ctx.clave(x[0]) == k_v and ctx.clave(x[1]) == k_n for x in nuevos):
            nuevos.append([viejo, nuevo])
        if nuevos != pares:
            print('      🪪 alias: %s → %s' % (viejo, nuevo))
            if ctx.aplicar:
                ak['pares'] = nuevos
                _escribir(ctx.datos, AKAS, ak)


def _nick_nuevo(actual, nuevo):
    """El apodo de DRA con el nombre nuevo: lo que va antes de la última barra queda («#23 | FLB | Bloody» -> «#23 | FLB |
    Tigre»); sin barras, el nombre nuevo. Sin apodo, nada (`None`): el /apodo toma el nombre de la Lista, que ya cambió.
    Hasta 32 caracteres (el tope de Discord): si no entra con las marcas, sólo el nombre (el /apodo las vuelve a poner)."""
    a = (actual or '').strip()
    if not a:
        return None
    if '|' in a:
        x = '%s | %s' % (a.rsplit('|', 1)[0].rstrip(), nuevo)
        return x if len(x) <= 32 else nuevo[:32]
    return nuevo[:32]


def _nick_dra(did, nuevo, aplicar):
    """✏️ Le pone el nombre nuevo a su apodo de DRA. `(ok, qué pasó)`: un apodo que no se puede tocar (el dueño del
    servidor, o no está en DRA) no frena el cambio de AKA, sólo se dice. Sin `aplicar`, sólo dice qué haría."""
    try:
        import requests
        import fotos as F
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return False, 'sin el token del bot: el apodo queda como está'
        h = {'Authorization': 'Bot ' + tok}
        r = requests.get('%s/guilds/%s/members/%s' % (API, GUILD_DRA, did), headers=h, timeout=20)
        if r.status_code == 404:
            return False, 'no está en DRA'
        if not r.ok:
            return False, 'Discord dijo %s al leer su apodo' % r.status_code
        actual = r.json().get('nick') or ''
        nick = _nick_nuevo(actual, nuevo)
        if nick is None or nick == actual:
            return True, 'el apodo no cambia (%s)' % (actual or 'sin apodo')
        if not aplicar:
            return True, 'cambiaría el apodo: %s -> %s' % (actual, nick)
        r = requests.patch('%s/guilds/%s/members/%s' % (API, GUILD_DRA, did), timeout=20,
                           headers=dict(h, **{'Content-Type': 'application/json', 'X-Audit-Log-Reason': 'Liga Global: cambio de AKA (Tienda)'}),
                           data=json.dumps({'nick': nick}))
        if r.status_code in (200, 204):
            return True, 'apodo: %s -> %s' % (actual, nick)
        return False, 'Discord dijo %s al cambiar el apodo' % r.status_code
    except Exception as e:                               # noqa: BLE001
        return False, 'no pude cambiar el apodo (%s)' % str(e)[:80]


def aka(p, ctx):
    """✏️ Un cambio de AKA comprado en la Tienda. El objeto ya lo cobró y revisó el nombre con lo que sabía; acá se revisa
    con la Lista de verdad, y si pasa, como `renombrar` (la Lista y el alias viejo -> nuevo) más el apodo de DRA. Si no
    pasa, error con el motivo en palabras: el objeto devuelve los Puntos."""
    # 🧹 vive en bot/ y no en comun/: comun/ entera entra en la huella de las cuatro cartas y las redibujaría todas
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import filtro_nombres as FN
    from comun.claves import clave as CL
    d = p['datos']
    did = str(d.get('id') or '')
    nuevo = FN.limpio(d.get('nuevo'))
    viejo = ctx.nombre(did, d.get('n'))
    # ¿ya está? (el runner murió entre escribir la Lista y commitear los hechos): el padrón ya con el nuevo, o la Lista
    hecho = bool(nuevo) and limpio(viejo) == nuevo
    if hecho:
        viejo = limpio(d.get('n'))
    elif viejo and ctx.lista.existe(nuevo) and not ctx.lista.existe(viejo):
        hecho = True
    if not hecho:
        if not viejo or not ctx.lista.existe(viejo):
            return 'error', 'No te encontramos en la Lista'
        n, err = FN.validar(d.get('nuevo'), actual=viejo, ocupados=ctx.ocupados(), yo=CL(viejo), famoso=ctx.famoso)
        if err:
            return 'error', FN.MOTIVOS.get(err, err)
        ok, motivo = ctx.lista.renombrar(viejo, n, 'Tienda, %s: cambio de AKA comprado' % _fecha_et(ctx.ahora))
        if not ok:
            return 'error', motivo or 'No se pudo cambiar en la Lista'
        nuevo = n
    _alias(ctx, viejo, nuevo)
    if ctx.aplicar:
        ok, que = ctx.nick(did, nuevo)
        print('      %s %s' % ('🏷️' if ok else '⚠️', que))
    else:
        print('      🏷️ (simulacro) el apodo de DRA pasaría a llevar «%s»' % nuevo)
    return 'aplicado', ''


def mes(p, ctx):
    d = p['datos']
    m_, sv, cat = d.get('mes'), d.get('sv'), d.get('cat')
    if cat not in CATS_MES:
        return 'error', 'a esa categoría no se le suma un ganador a mano'
    reg = _leer(ctx.datos, MES, {}) or {}
    m = (reg.get('meses') or {}).get(m_) or {}
    if not m.get('cerrado'):
        return 'error', 'el mes %s todavía no cerró' % m_
    x = ((((m.get('sv') or {}).get(sv) or {}).get('cats')) or {}).get(cat)
    if not x:
        return 'error', 'ese premio no existe: %s de %s en %s' % (cat, sv, m_)
    quien = ctx.nombre(d.get('id'), d.get('n'))
    k = ctx.clave(quien)
    nom = x.setdefault('nom', [])
    fila = next((y for y in nom if ctx.clave(y.get('op')) == k or ctx.clave(y.get('n')) == k), None)
    if fila and (fila['op'] == x.get('gana') or fila['op'] in (x.get('tambien') or [])):
        return 'aplicado', ''
    if not fila:
        fila = ctx.fila_mes(m_, sv, cat, quien)
        nom.append(fila)
    x.setdefault('tambien', []).append(fila['op'])
    # 🔒 el premio congelado, como al cierre (`mes_awards.cerrar()`): quién, su Discord y cuánto. Lo cobra por ahí
    # (`tienda()` los Puntos, `drops_merito.de_mes_awards()` los drops desde noviembre)
    premio = x.setdefault('premio', [])
    personas = ([q for q in fila.get('quien') or [fila['op']] if q] if cat == 'staff' else [fila['op']])
    for q in personas:
        if not any(pp and pp[0] == q for pp in premio):
            premio.append([q, str(d.get('id') or ''), ctx.paga(cat, m_)])
    nota = '%s, agregado a mano el %s: %s' % (fila['op'], _fecha_et(ctx.ahora), d.get('motivo', ''))
    x['nota'] = (x.get('nota') + ' · ' if x.get('nota') else '') + nota
    print('      🏆 %s %s %s: también %s' % (m_, sv, cat, fila['op']))
    if ctx.aplicar:
        _escribir(ctx.datos, MES, reg)
    return 'aplicado', ''


def puntos(p, ctx):
    """✋ Puntos de Temporada a mano: una fila «Ajuste» del evento `ev` (`sheet/ajustes_mano.py`), una vez por pedido (su
    id va en la nota). Con el nombre y el país con que esa persona ya está en los resultados, si está; si no, los de la
    Lista."""
    import espejo_t1 as EJ
    import ajustes_mano as AJ
    from comun.claves import clave
    d = p['datos']
    try:
        ev, pts = int(d.get('ev')), int(d.get('puntos'))
    except (TypeError, ValueError):
        return 'error', 'el evento y los puntos tienen que ser números'
    if not pts or abs(pts) > PUNTOS_MAX:
        return 'error', 'los puntos van de -%d a %d, y no 0' % (PUNTOS_MAX, PUNTOS_MAX)
    quien = ctx.nombre(d.get('id'), d.get('n'))
    if not quien:
        return 'error', 'no encontré a esa persona en la Lista'
    doc = EJ.leer('Resultados', base=ctx.base)
    if doc is None:
        return 'error', 'no encontré los resultados de la temporada'
    filas = [list(f) for f in doc.get('filas') or []]
    del_ev = [i for i, f in enumerate(filas) if str(f[0]).strip() == str(ev)]
    jugadas = AJ.sin_ajustes([filas[i] for i in del_ev])
    if not jugadas:
        return 'error', 'el evento #%d no tiene resultados en esta temporada' % ev
    # 🔁 una vez: el id del pedido ya está en una fila (el runner murió antes de commitear los hechos)
    if any(AJ.id_de(filas[i]) == p['id'] for i in del_ev):
        return 'aplicado', ''
    k = clave(quien)
    suyas = [f for f in filas if not AJ.es_ajuste(f) and clave(f[4]) == k]
    if suyas:
        nombre, cc = str(suyas[-1][4]), str((suyas[-1] + [''] * 6)[5] or '')
    else:
        hoy = ctx.lista.pais_de(quien)
        nombre, cc = quien, (hoy[0] if hoy else '')
    motivo = str(d.get('motivo') or '').strip()
    nota = 'A mano: %s (Dlx, %s) · %s' % (motivo, _et(ctx.ahora).strftime('%d/%m/%Y'), p['id'])
    fila = AJ.fila(jugadas, nombre, cc, pts, nota)
    # detrás de la última fila de su evento: el evento sigue junto (como lo deja `resultados.reescribir()`)
    filas.insert(del_ev[-1] + 1, fila)
    print('      ✋ #%d %s %s%d puntos de Temporada (%s)' % (ev, nombre, '+' if pts > 0 else '', pts, motivo))
    if ctx.aplicar and EJ.al_escribir('Resultados', doc.get('cabecera') or [], filas, base=ctx.base) is None:
        return 'error', 'no pude escribir los resultados de la temporada'
    return 'aplicado', ''


ACCIONES = {'insignia': insignia, 'pais': pais, 'renombrar': renombrar, 'mes': mes, 'puntos': puntos, 'aka': aka}


def aplicar_uno(p, ctx):
    f = ACCIONES.get(p.get('tipo'))
    if not f or not isinstance(p.get('datos'), dict):
        return 'error', 'no sé hacer eso'
    try:
        return f(p, ctx)
    except Exception as e:                               # noqa: BLE001
        return 'error', 'algo falló al aplicarlo: %s' % str(e)[:160]


def correr(pedidos, ctx):
    """Aplica cada pedido una vez. Devuelve `{id: {estado, error, t}}` para el objeto (también los ya hechos, por si el
    aviso anterior no llegó)."""
    reg = _leer(ctx.datos, HECHOS, {}) or {}
    hechos = reg.get('hechos') or {}
    estados = {}
    for p in pedidos or []:
        pid = str(p.get('id') or '')
        if not re.match(r'^am-[a-z0-9]{8,32}$', pid):
            continue
        if pid in hechos:
            h = hechos[pid]
            estados[pid] = {'estado': h[0], 'error': h[2], 't': h[3]}
            print('   ✋ %s ya estaba: %s' % (pid, h[0]))
            continue
        print('   ✋ %s · %s · %s' % (pid, p.get('tipo'), (p.get('datos') or {}).get('n', '')))
        est, err = aplicar_uno(p, ctx)
        print('      %s%s' % ('✅ aplicado' if est == 'aplicado' else '⚠️ no: ', err))
        t = int(ctx.ahora.timestamp() * 1000)
        if ctx.aplicar:
            hechos[pid] = [est, _iso(ctx.ahora), err, t]
        estados[pid] = {'estado': est, 'error': err, 't': t}
    if ctx.aplicar and estados:
        nuevos = dict(sorted(hechos.items(), key=lambda kv: kv[1][1])[-GUARDA:])
        _escribir(ctx.datos, HECHOS, {'_leeme': 'Lo de «A mano» (Dashboard) que ya aplicó el ciclo: {id: [estado, cuándo, '
                                                'error, ms]}. Lo escribe bot/a_mano.py; si está acá no se vuelve a aplicar.',
                                      'hechos': nuevos}, indent=0)
    return estados


def opciones(ctx):
    """Lo que se puede elegir en el Dashboard: las insignias, los países que la Lista conoce, los premios cerrados y los
    eventos de la temporada (para los Puntos de Temporada)."""
    out = {'insignias': list(ctx.insignias())}
    paises = {}
    try:
        from padron_t1 import PAIS_ISO
        paises.update({c: n for n, c in PAIS_ISO.items()})
    except Exception:                                    # noqa: BLE001
        pass
    try:
        paises.update(ctx.lista.paises())
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin los países de la Lista (%s)' % str(e)[:80])
    out['paises'] = sorted([[c, n] for c, n in paises.items()], key=lambda x: x[1].lower())
    reg = _leer(ctx.datos, MES, {}) or {}
    mes_ = []
    for m_, m in sorted((reg.get('meses') or {}).items(), reverse=True):
        if not m.get('cerrado'):
            continue
        for sv, s in sorted((m.get('sv') or {}).items()):
            cats = [c for c in CATS_MES if ((s.get('cats') or {}).get(c) or {}).get('nom')]
            if cats:
                mes_.append([m_, sv, cats])
        if len({x[0] for x in mes_}) >= MESES_OFRECE:
            break
    out['mes'] = mes_
    # ✏️ para el cambio de AKA de la Tienda: los nombres y alias ocupados y los famosos, así el objeto no cobra lo que acá
    # se va a rechazar seguro (`pedirAka()` de bot/tienda.js)
    try:
        import famosos as FA
        out['aka'] = {'ocupados': ctx.ocupados(), 'famosos': sorted(FA._CON_ADORNOS)}
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin los nombres ocupados (%s)' % str(e)[:80])
    # 🗓️ los eventos de la temporada, los más nuevos primero: `[número, nombre, servidor, fecha]`
    try:
        import espejo_t1 as EJ
        evs = []
        for f in EJ.crudas('Eventos Procesados', base=ctx.base):
            f = list(f) + [''] * 4
            if str(f[0]).strip().isdigit():
                evs.append([int(str(f[0]).strip()), str(f[1] or '').strip()[:40], str(f[2] or '').strip()[:10],
                            str(f[3] or '').strip()[:5]])
        out['eventos'] = sorted(evs, key=lambda x: -x[0])[:EVENTOS_OFRECE]
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ sin los eventos (%s)' % str(e)[:80])
    return out


# ── el objeto ──────────────────────────────────────────────────────────────────────────────────────────────────────
def _objeto(metodo, ruta, cuerpo=None):
    """El objeto, con la clave del ciclo. `None` sin token o sin respuesta: lo pendiente espera a la vuelta siguiente."""
    try:
        import requests
        import fotos as F
        import clave_ciclo as CC
        tok = F.env('DISCORD_TOKEN', obligatorio=False)
        if not tok:
            return None
        h = {'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'}
        r = (requests.get(WORKER + ruta, headers=h, timeout=30) if metodo == 'GET' else
             requests.post(WORKER + ruta, data=json.dumps(cuerpo, ensure_ascii=False).encode('utf-8'), headers=h, timeout=30))
        return r.json() if r.ok else None
    except Exception as e:                               # noqa: BLE001
        print('   ⚠️ el objeto no contestó (%s)' % str(e)[:80])
        return None


def del_repo(ctx):
    """📝 LO QUE DLX PIDIÓ POR CHAT (22/12/2026, «sí, dale», a los que se verificaron con un AKA y quedaron con su nombre viejo de
    Discord): datos/a_mano_repo.json, con el formato de la cola del Dashboard. Sólo los que siguen llamándose `n`: así uno ya
    hecho, o alguien que después se cambió el nombre, no se vuelve a tocar aunque `hechos` lo haya olvidado."""
    out = []
    for p in (_leer(ctx.datos, 'a_mano_repo.json', {}) or {}).get('pedidos') or []:
        d = p.get('datos') or {}
        if p.get('tipo') == 'renombrar' and ctx.nombre(d.get('id')) == d.get('n'):
            out.append(p)
    return out


def main_ciclo(aplicar):
    print('\n══ ✋ A MANO ══')
    x = _objeto('GET', '/avisos/a-mano-ciclo')
    if x is None:
        print('   sin el objeto (o sin la clave del ciclo): lo pendiente espera a la próxima vuelta')
        return 0
    pedidos = x.get('pedidos') or []
    ctx = Ctx(aplicar)
    print('   %d esperando' % len(pedidos))
    estados = correr(pedidos, ctx)
    correr(del_repo(ctx), ctx)
    if not aplicar:
        print('   (simulacro: no escribí nada ni le avisé al objeto — `--aplicar`)')
        return 0
    r = _objeto('POST', '/avisos/a-mano-estados', {'estados': estados, 'opciones': opciones(ctx)})
    print('   %s' % ('✅ el objeto ya sabe cómo le fue a %d' % len(estados) if r and r.get('ok')
                     else '⚠️ no le pude avisar al objeto: se repite en la próxima vuelta'))
    return 0


# ── self-check ─────────────────────────────────────────────────────────────────────────────────────────────────────
class _ListaFalsa:
    def __init__(self, filas, banderas=None):
        self.f = dict(filas)          # nombre -> cc
        self.ban = dict(banderas or {})   # nombre -> la bandera del nombre, cuando no es la de su país
        self.llamadas = []

    def _k(self, n):
        return next((x for x in self.f if _norm(x) == _norm(n)), None)

    def pais_de(self, n):
        k = self._k(n)
        return (self.f[k], self.ban.get(k, bandera(self.f[k]))) if k else None

    def existe(self, n):
        return self._k(n) is not None

    def pais(self, n, cc, motivo):
        self.llamadas.append(('pais', n, cc, motivo))
        if cc == 'zz':
            return False, '«zz» no es un código de país que la Lista conozca'
        self.f[self._k(n)] = cc
        self.ban.pop(self._k(n), None)
        return True, ''

    def renombrar(self, v, nuevo, motivo):
        self.llamadas.append(('renombrar', v, nuevo))
        k = self._k(v)
        if not k:
            return False, '«%s» está 0 veces en la Lista: no sé a cuál renombrar' % v
        if self._k(nuevo):
            return False, '«%s» ya está en la Lista (fila 9): no se renombra' % nuevo
        self.f[nuevo] = self.f.pop(k)
        return True, ''

    def paises(self):
        return {'ve': 'Venezuela', 'ar': 'Argentina'}


def _self_check():
    import shutil
    import tempfile
    print('\n══ ✋ A MANO ══\n')
    mal = 0

    def ok(c, que, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', que, ('\n      ' + str(extra)[:300]) if (extra and not c) else ''))

    tmp = tempfile.mkdtemp(prefix='a_mano_')
    try:
        padron = [{'raw': 'Makmah', 'discord_id': '111111111111111111'}, {'raw': 'Dynoco', 'discord_id': '222222222222222222'},
                  {'raw': 'Ceko', 'discord_id': '333333333333333333'}]
        mes_aw = {'meses': {'2026-10': {'cerrado': '2026-11-04T23:27:36Z', 'sv': {'FRZ': {'cats': {
            'rapero': {'nom': [{'op': 'Scritura', 'n': 'Scritura', 'pts': 9375, 'oro': 0, 'ev': 2}], 'gana': 'Scritura',
                       'premio': [['Scritura', '1559007314126704653', 1000]]},
            'staff': {'nom': [{'op': 'Ceko', 'n': 'Ceko', 'q': 'Ceko', 'quien': ['Ceko'], 'd': '2 fechas de staff'}], 'gana': 'Ceko',
                      'premio': [['Ceko', '333333333333333333', 1000]]}}}}},
            '2026-11': {'sv': {'FRZ': {'cats': {'rapero': {'nom': [{'op': 'A'}]}}}}}}}
        for n, x in ((PADRON, padron), (MES, mes_aw), (AKAS, {'pares': [['Makma', 'Makmah']], 'no_confundir': [['Ragna', 'Ragnar', 'x']]})):
            _escribir(tmp, n, x)
        lista = _ListaFalsa({'Makmah': 'ar', 'Dynoco': 'cl', 'Ceko': 'cl', 'Ragna': 'cl'})
        T = dt.datetime(2026, 12, 1, 20, 12, tzinfo=dt.timezone.utc)

        def ctx(aplicar=True):
            return Ctx(aplicar, datos=tmp, lista=lista, ahora=T, insignias=['debut', 'mes_sv_rapero'],
                       fila_mes=lambda m, s, c, q: {'op': q, 'n': q, 'pts': 17000, 'oro': 2, 'ev': 3}, paga=lambda c, m: 1000)
        P = [{'id': 'am-0000000001', 'tipo': 'pais', 'datos': {'id': '111111111111111111', 'n': 'Makmah 🇦🇷', 'cc': 've', 'motivo': 'es de Venezuela'}},
             {'id': 'am-0000000002', 'tipo': 'insignia', 'datos': {'id': '222222222222222222', 'n': 'Dynoco', 'insignia': 'debut', 'motivo': 'su primer evento'}},
             {'id': 'am-0000000003', 'tipo': 'mes', 'datos': {'id': '222222222222222222', 'n': 'Dynoco', 'mes': '2026-10', 'sv': 'FRZ', 'cat': 'rapero',
                                                              'motivo': 'dáselo también a Dynoco'}},
             {'id': 'am-0000000004', 'tipo': 'renombrar', 'datos': {'id': '333333333333333333', 'n': 'Ceko', 'nuevo': 'Cekito 🇨🇱', 'motivo': 'su aka nueva'}},
             {'id': 'am-0000000005', 'tipo': 'insignia', 'datos': {'id': '999', 'n': '', 'insignia': 'debut', 'motivo': 'x'}},
             {'id': 'am-0000000006', 'tipo': 'insignia', 'datos': {'id': '222222222222222222', 'n': 'Dynoco', 'insignia': 'inventada', 'motivo': 'x'}},
             {'id': 'am-0000000007', 'tipo': 'pais', 'datos': {'id': '222222222222222222', 'n': 'Dynoco', 'cc': 'zz', 'motivo': 'x'}},
             {'id': 'am-0000000008', 'tipo': 'mes', 'datos': {'id': '222222222222222222', 'n': 'Dynoco', 'mes': '2026-11', 'sv': 'FRZ', 'cat': 'rapero', 'motivo': 'x'}},
             {'id': 'am-0000000009', 'tipo': 'renombrar', 'datos': {'id': '111111111111111111', 'n': 'Makmah', 'nuevo': 'Ragna', 'motivo': 'x'}},
             {'id': 'am-0000000010', 'tipo': 'borrar', 'datos': {}}, {'id': 'mal id', 'tipo': 'pais', 'datos': {}}]
        # 👀 el simulacro no escribe nada
        antes = {n: open(os.path.join(tmp, n), 'rb').read() for n in (PADRON, MES, AKAS)}
        lista0 = dict(lista.f)
        lista.f = dict(lista0)
        e0 = correr(P[:4], Ctx(False, datos=tmp, lista=_ListaFalsa(lista0), ahora=T, insignias=['debut'], fila_mes=ctx().fila_mes, paga=ctx().paga))
        ok(all(open(os.path.join(tmp, n), 'rb').read() == antes[n] for n in antes) and not os.path.exists(os.path.join(tmp, HECHOS))
           and not os.path.exists(os.path.join(tmp, INSIGNIAS)) and len(e0) == 4,
           'sin --aplicar dice qué haría y no escribe ningún archivo')
        with contextlib.redirect_stdout(io.StringIO()):
            e = correr(P, ctx())
        ok(set(e) == {'am-%010d' % i for i in range(1, 11)}, 'cada pedido con id válido tiene su estado; uno sin id válido, ninguno', sorted(e))
        ok(e['am-0000000001']['estado'] == 'aplicado' and lista.f['Makmah'] == 've'
           and lista.llamadas[0][:3] == ('pais', 'Makmah', 've') and 'A mano, 01/12/2026 3:12 PM ET: es de Venezuela' == lista.llamadas[0][3],
           'el país: por el nombre de la Lista (el padrón, por su Discord), con el motivo y la hora en ET', lista.llamadas[:1])
        ins = _leer(tmp, INSIGNIAS, {})
        ok(e['am-0000000002']['estado'] == 'aplicado' and ins['dadas'] == [{'id': 'am-0000000002', 'quien': 'Dynoco', 'insignia': 'debut',
                                                                             'motivo': 'su primer evento', 't': '2026-12-01T20:12:00Z'}],
           'la insignia: a datos/insignias_a_mano.json, con quién, cuál, el motivo y cuándo', ins)
        x = _leer(tmp, MES, {})['meses']['2026-10']['sv']['FRZ']['cats']['rapero']
        ok(e['am-0000000003']['estado'] == 'aplicado' and x['tambien'] == ['Dynoco'] and x['gana'] == 'Scritura'
           and x['nom'][-1] == {'op': 'Dynoco', 'n': 'Dynoco', 'pts': 17000, 'oro': 2, 'ev': 3}
           and x['premio'] == [['Scritura', '1559007314126704653', 1000], ['Dynoco', '222222222222222222', 1000]]
           and x['nota'].startswith('Dynoco, agregado a mano el 01/12/2026'),
           'los MES AWARDS: como Dynoco el 01/12 —su fila, «tambien», el premio con su Discord, la nota— y Scritura conserva el suyo', x)
        ak = _leer(tmp, AKAS, {})
        ok(e['am-0000000004']['estado'] == 'aplicado' and 'Cekito' in lista.f and 'Ceko' not in lista.f
           and ['Ceko', 'Cekito'] in ak['pares'] and ('renombrar', 'Ceko', 'Cekito') in lista.llamadas,
           'renombrar: sin la bandera (la pone la Lista, la de su país) y con el alias viejo → nuevo', ak.get('pares'))
        ok(e['am-0000000005']['estado'] == 'error' and e['am-0000000005']['error'] == 'no encontré a esa persona en la Lista',
           'quien no está en la Lista: error, y lo dice', e['am-0000000005'])
        ok(e['am-0000000006']['error'] == 'esa insignia no está en el catálogo'
           and e['am-0000000007']['error'] == '«zz» no es un código de país que la Lista conozca'
           and e['am-0000000008']['error'] == 'el mes 2026-11 todavía no cerró'
           and e['am-0000000009']['error'].startswith('«Ragna» ya está en la Lista')
           and e['am-0000000010']['error'] == 'no sé hacer eso',
           'los errores, en palabras: insignia que no existe, país raro, mes abierto, nombre ocupado, tipo raro',
           {k: v['error'] for k, v in e.items() if v['estado'] == 'error'})
        # 🔁 otra vuelta con los mismos: nada se aplica dos veces, y se repite el aviso
        n_llamadas = len(lista.llamadas)
        mes_antes = open(os.path.join(tmp, MES), 'rb').read()
        with contextlib.redirect_stdout(io.StringIO()):
            e2 = correr(P, ctx())
        ok(e2 == e and len(lista.llamadas) == n_llamadas and open(os.path.join(tmp, MES), 'rb').read() == mes_antes
           and len(_leer(tmp, INSIGNIAS, {})['dadas']) == 1, 'la segunda vuelta no aplica nada dos veces y repite los mismos estados')
        # 💥 y si el runner murió después de escribir y antes de commitear los hechos: cada acción ve que ya está
        os.remove(os.path.join(tmp, HECHOS))
        with contextlib.redirect_stdout(io.StringIO()):
            e3 = correr(P[:4], ctx())
        x3 = _leer(tmp, MES, {})['meses']['2026-10']['sv']['FRZ']['cats']['rapero']
        ok(all(v['estado'] == 'aplicado' for v in e3.values()) and len(lista.llamadas) == n_llamadas and x3['tambien'] == ['Dynoco']
           and len(x3['premio']) == 2 and len(_leer(tmp, INSIGNIAS, {})['dadas']) == 1 and _leer(tmp, AKAS, {})['pares'].count(['Ceko', 'Cekito']) == 1,
           'sin los hechos, tampoco: el país que ya tiene, el nombre ya cambiado, el ganador que ya está')
        # 🏳️ el caso de Makmah (01/12/2026): `ve` en País y la bandera de Argentina en el nombre. No es «ya está»
        lista3 = _ListaFalsa({'Makmah': 've'}, {'Makmah': bandera('ar')})
        pm = {'id': 'am-0000000013', 'tipo': 'pais', 'datos': {'id': '111111111111111111', 'n': 'Makmah', 'cc': 've', 'motivo': 'la bandera'}}
        with contextlib.redirect_stdout(io.StringIO()):
            e5 = correr([pm], Ctx(True, datos=tmp, lista=lista3, ahora=T, insignias=['debut']))
            e6 = correr([dict(pm, id='am-0000000014')], Ctx(True, datos=tmp, lista=lista3, ahora=T, insignias=['debut']))
        ok(e5['am-0000000013']['estado'] == 'aplicado' and lista3.llamadas == [('pais', 'Makmah', 've', 'A mano, 01/12/2026 3:12 PM ET: la bandera')]
           and lista3.pais_de('Makmah') == ('ve', bandera('ve')) and e6['am-0000000014']['estado'] == 'aplicado' and len(lista3.llamadas) == 1,
           'el país con la bandera equivocada en el nombre se reescribe; con las dos bien, no se toca', lista3.llamadas)
        # 🧱 staff: la fila con `quien`; NO CONFUNDIR frena el alias
        with contextlib.redirect_stdout(io.StringIO()):
            e4 = correr([{'id': 'am-0000000011', 'tipo': 'mes', 'datos': {'id': '111111111111111111', 'n': 'Makmah', 'mes': '2026-10', 'sv': 'FRZ',
                                                                            'cat': 'staff', 'motivo': 'fue host'}}], Ctx(True, datos=tmp, lista=lista, ahora=T, insignias=['debut'], paga=lambda c, m: 1000))
        xs = _leer(tmp, MES, {})['meses']['2026-10']['sv']['FRZ']['cats']['staff']
        ok(e4['am-0000000011']['estado'] == 'aplicado' and xs['nom'][-1]['quien'] == ['Makmah'] and xs['premio'][-1][:2] == ['Makmah', '111111111111111111'],
           'el staff del mes: su fila trae `quien` y cobra por `premio`', xs)
        lista2 = _ListaFalsa({'Ragnar': 'cl'})
        pad2 = [{'raw': 'Ragnar', 'discord_id': '444444444444444444'}]
        _escribir(tmp, PADRON, pad2)
        with contextlib.redirect_stdout(io.StringIO()):
            correr([{'id': 'am-0000000012', 'tipo': 'renombrar', 'datos': {'id': '444444444444444444', 'n': 'Ragnar', 'nuevo': 'Ragna', 'motivo': 'x'}}],
                   Ctx(True, datos=tmp, lista=lista2, ahora=T, insignias=['debut']))
        ok(not any(_norm(a) == 'ragnar' for a, _b in _leer(tmp, AKAS, {})['pares']), 'dos personas de NO CONFUNDIR: el alias no se escribe')
        # ✋ LOS PUNTOS DE TEMPORADA: una fila «Ajuste» en t1_resultados.json, en una carpeta aparte (la que lee
        # `espejo_t1` con `base`: la de verdad no se toca)
        _check_puntos(ok, T)
        # ✏️ el cambio de AKA comprado en la Tienda
        _check_aka(ok, T)
        # 📋 lo que se ofrece en el Dashboard
        o = opciones(ctx())
        ok(o['insignias'] == ['debut', 'mes_sv_rapero'] and ['ve', 'Venezuela'] in o['paises'] and o['mes'] == [['2026-10', 'FRZ', ['rapero', 'staff']]],
           'las opciones: el catálogo, los países que la Lista conoce y sólo los premios cerrados', o['mes'])
        ok(_motivo_de('   fila 3 ...\n   ⚠️ «X» está 2 veces en la Lista: no sé a cuál\n') == '«X» está 2 veces en la Lista: no sé a cuál',
           'el motivo de una negativa de la Lista, de su línea con ⚠️')
        # 🔗 la lista de lo que se puede pedir es la misma en el objeto y acá
        try:
            with io.open(os.path.join(SCR, 'avisos.js'), encoding='utf-8') as f:
                js = f.read()
            tipos = re.findall(r"'(\w+)'", re.search(r'A_MANO_TIPOS = \[(.*?)\]', js).group(1))
            toque = re.findall(r"'(\w+)'", re.search(r'A_MANO_AL_TOQUE = \[(.*?)\]', js).group(1))
            cats = re.findall(r"'(\w+)'", re.search(r'A_MANO_CATS_MES = \[(.*?)\]', js).group(1))
            tienda = re.findall(r"'(\w+)'", re.search(r'A_MANO_TIENDA = \[(.*?)\]', js).group(1))
            ok(sorted((set(tipos) - set(toque)) | set(tienda)) == sorted(ACCIONES) and tuple(cats) == CATS_MES,
               'lo que el objeto manda al ciclo (%s) es lo que este paso sabe hacer, y las categorías coinciden'
               % ', '.join(sorted((set(tipos) - set(toque)) | set(tienda))))
            tope = re.search(r'A_MANO_PUNTOS_MAX = (\d+)', js)
            ok(bool(tope) and int(tope.group(1)) == PUNTOS_MAX, 'el tope de los Puntos de Temporada es el mismo en el objeto y acá (%d)' % PUNTOS_MAX)
        except (OSError, AttributeError) as ex:
            ok(False, 'no pude leer `A_MANO_TIPOS` de bot/avisos.js (%s)' % ex)
        # 🗂️ el archivo que lee insignias.py existe en el repo (guardar.sh lo pide)
        ok(os.path.exists(os.path.join(DATOS, INSIGNIAS)) and os.path.exists(os.path.join(DATOS, HECHOS)),
           'datos/%s y datos/%s están en el repo' % (INSIGNIAS, HECHOS))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal


def _check_aka(ok, T):
    """✏️ El cambio de AKA comprado en la Tienda, sobre una carpeta y una Lista de mentira: lo que pasa se aplica como un
    renombre más el apodo de DRA; lo que no, vuelve con el motivo en palabras (y el objeto devuelve los Puntos)."""
    import shutil
    import tempfile
    tmp = tempfile.mkdtemp(prefix='a_mano_aka_')
    try:
        _escribir(tmp, PADRON, [{'raw': 'Tigrito', 'discord_id': '700000000000000001'}, {'raw': 'Oasis', 'discord_id': '700000000000000002'},
                                {'raw': 'Fantasma', 'discord_id': '700000000000000004'}])
        _escribir(tmp, AKAS, {'pares': [['Park ji sunk', 'Oasis']], 'no_confundir': []})
        _escribir(tmp, 'akas.json', {'pares': [['El Viejo Tigre', 'Tigrito']]})
        lista = _ListaFalsa({'Tigrito': 'co', 'Oasis': 'cl'})
        nicks = []

        def nick(did, nuevo):
            nicks.append((did, nuevo))
            return True, 'apodo de prueba'

        def c(aplicar=True):
            return Ctx(aplicar, datos=tmp, lista=lista, ahora=T, insignias=['debut'], famoso=lambda n: _norm(n) in ('chuty', 'chutyy'), nick=nick)
        oc = c().ocupados()
        ok(oc.get('oasis') == 'oasis' and oc.get('parkjisunk') == 'oasis' and oc.get('elviejotigre') == 'tigrito',
           'los ocupados: los nombres del padrón y los alias de las dos listas, con su dueño', oc)

        def pedido(i, did, n, nuevo):
            return {'id': 'am-aka%07d' % i, 'tipo': 'aka', 'datos': {'id': did, 'n': n, 'nuevo': nuevo, 'precio': 10000, 'pieza': 'S1',
                                                                      'motivo': 'Lo compró en la Tienda'}}
        P = [pedido(1, '700000000000000001', 'Tigrito', 'El Tigre'),
             pedido(2, '700000000000000002', 'Oasis', 'Tigrito'),
             pedido(3, '700000000000000002', 'Oasis', 'El Viejo Tigre'),
             pedido(4, '700000000000000002', 'Oasis', 'Chutyy'),
             pedido(5, '700000000000000002', 'Oasis', 'Put0 Amo'),
             pedido(6, '700000000000000002', 'Oasis', '<@123>'),
             pedido(7, '700000000000000003', 'Nadie', 'Alguien'),
             pedido(8, '700000000000000004', 'Fantasma', 'Fantasmita')]
        with contextlib.redirect_stdout(io.StringIO()):
            e0 = correr(P[:1], Ctx(False, datos=tmp, lista=_ListaFalsa(dict(lista.f)), ahora=T, insignias=['debut'],
                                   famoso=lambda n: False, nick=nick))
        ok(e0['am-aka0000001']['estado'] == 'aplicado' and 'Tigrito' in lista.f and not nicks and not os.path.exists(os.path.join(tmp, HECHOS)),
           'sin --aplicar dice qué haría: ni la Lista ni el apodo')
        with contextlib.redirect_stdout(io.StringIO()):
            e = correr(P, c())
        ak = _leer(tmp, AKAS, {})
        ok(e['am-aka0000001']['estado'] == 'aplicado' and 'El Tigre' in lista.f and 'Tigrito' not in lista.f
           and ['Tigrito', 'El Tigre'] in ak['pares'] and nicks == [('700000000000000001', 'El Tigre')]
           and any(x[0] == 'renombrar' and x[1:3] == ('Tigrito', 'El Tigre') for x in lista.llamadas),
           'un nombre que pasa: la Lista, el alias viejo -> nuevo y el apodo de DRA', [lista.llamadas, nicks])
        err = {k: v['error'] for k, v in e.items() if v['estado'] == 'error'}
        ok(err.get('am-aka0000002') == 'Ese nombre ya es de otra persona de la Liga'
           and err.get('am-aka0000003') == 'Ese nombre ya es de otra persona de la Liga'
           and err.get('am-aka0000004') == 'Ese nombre es de un rapero conocido'
           and err.get('am-aka0000005') == 'Ese nombre no pasa el filtro de palabras'
           and err.get('am-aka0000006', '').startswith('El nombre sólo puede llevar')
           and err.get('am-aka0000007') == 'No te encontramos en la Lista'
           and err.get('am-aka0000008') == 'No te encontramos en la Lista' and len(nicks) == 1,
           'lo que no pasa vuelve con el motivo en palabras (el nombre de otro, su alias, un famoso, el filtro, signos, sin Lista)', err)
        # ✏️ «Tigrito» quedó libre... pero es alias de El Tigre ahora: tampoco
        with contextlib.redirect_stdout(io.StringIO()):
            e2 = correr([pedido(9, '700000000000000002', 'Oasis', 'Tigrito')], c())
        ok(e2['am-aka0000009']['error'] == 'Ese nombre ya es de otra persona de la Liga', 'el nombre viejo de alguien sigue siendo suyo (es su alias)')
        # 🔄 el caso de Mito: compró un nombre que ya era alias suyo
        with contextlib.redirect_stdout(io.StringIO()):
            tmp2 = tempfile.mkdtemp(prefix='a_mano_aka2_')
            _escribir(tmp2, AKAS, {'pares': [['Lizen', 'Mito'], ['Lizeninn', 'Mito'], ['Otro', 'Oasis']], 'no_confundir': []})
            cx = Ctx(True, datos=tmp2, lista=lista, ahora=T, insignias=['debut'], famoso=lambda n: False, nick=nick)
            _alias(cx, 'Mito', 'Lizeninn')
            _alias(cx, 'Mito', 'Lizeninn')
        ok(_leer(tmp2, AKAS, {})['pares'] == [['Lizen', 'Lizeninn'], ['Otro', 'Oasis'], ['Mito', 'Lizeninn']],
           '🔄 comprar un nombre que ya era su alias no deja un círculo, y sus otros alias lo siguen', _leer(tmp2, AKAS, {})['pares'])
        shutil.rmtree(tmp2, ignore_errors=True)
        # 💥 el runner murió después de renombrar en la Lista y antes de commitear los hechos: no se rechaza ni se repite
        os.remove(os.path.join(tmp, HECHOS))
        n_ll = len(lista.llamadas)
        with contextlib.redirect_stdout(io.StringIO()):
            e3 = correr(P[:1], c())
        ok(e3['am-aka0000001']['estado'] == 'aplicado' and len(lista.llamadas) == n_ll and _leer(tmp, AKAS, {})['pares'].count(['Tigrito', 'El Tigre']) == 1,
           'sin los hechos, el que ya se aplicó no se rechaza (su nombre ya es suyo) ni se repite')
        ok(_nick_nuevo('#23 | FLB | Tigrito', 'El Tigre') == '#23 | FLB | El Tigre' and _nick_nuevo('Tigrito', 'El Tigre') == 'El Tigre'
           and _nick_nuevo('', 'El Tigre') is None and _nick_nuevo('A' * 25 + ' | Tigrito', 'El Tigre') == 'El Tigre',
           'el apodo de DRA: se cambia el nombre (lo de después de la última barra); sin apodo no se pone uno; con el tope de 32')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def _check_puntos(ok, T):
    """✋ Los Puntos de Temporada a mano, de punta a punta sobre una carpeta de mentira: la fila se escribe una vez,
    sobrevive a que el evento se vuelva a leer (`resultados.reescribir()` de verdad) y suma puntos sin contar como
    evento."""
    import shutil
    import tempfile
    import espejo_t1 as EJ
    import ajustes_mano as AJ
    tmpb = tempfile.mkdtemp(prefix='a_mano_pts_')
    orig = (EJ.base_para_escribir, EJ.al_escribir)
    try:
        dat = os.path.join(tmpb, 'datos')
        os.makedirs(dat)
        cab = ['Evento #', 'Fecha', 'Servidor', 'Escala', 'Rapero', 'País', 'Posición', 'Puntos', 'MW pts', 'Puntos sin MW', 'Notas']
        e593 = [[593, '08/11', 'FFA', '16+', 'Oasis', 'cl', 'Campeón', 10000, '', 10000],
                [593, '08/11', 'FFA', '16+', 'Tam', 've', 'Semifinal', 2625, '', 2625]]
        res = ([[495, '21/10', 'DDF', '8-15', 'GHV🇨🇷', 'cr', 'Cuartos', 2000, '', 2000],
                [495, '21/10', 'DDF', '8-15', 'Tam', 've', 'Campeón', 5000, '', 5000]] + e593
               + [[600, '10/11', 'DRA', '4-7', 'Ceko', 'cl', 'Campeón', 3000, '', 3000]])
        with io.open(EJ.ruta('Resultados', base=tmpb), 'w', encoding='utf-8') as f:
            f.write(EJ.volcar('Resultados', cab, res))
        with io.open(EJ.ruta('Eventos Procesados', base=tmpb), 'w', encoding='utf-8') as f:
            f.write(EJ.volcar('Eventos Procesados', ['#', 'Evento', 'Servidor', 'Fecha'],
                              [[495, 'DUPLAS', 'DDF', '21/10'], [593, 'PANDILLAS VOL 3', 'FFA', '08/11'], [600, 'X', 'DRA', '10/11']]))
        _escribir(dat, PADRON, [{'raw': 'GHV', 'discord_id': '555555555555555555'}, {'raw': 'Nuevo', 'discord_id': '666666666666666666'}])
        lista = _ListaFalsa({'GHV': 'cr', 'Nuevo': 'mx'})

        def c(aplicar=True):
            return Ctx(aplicar, datos=dat, lista=lista, ahora=T, insignias=['debut'], base=tmpb)
        motivo = 'pasó con su equipo y no siguió (auditoría de pandillas)'
        P = [{'id': 'am-pts0000001', 'tipo': 'puntos', 'datos': {'id': '555555555555555555', 'n': 'GHV', 'ev': 593, 'puntos': 312, 'motivo': motivo}},
             {'id': 'am-pts0000002', 'tipo': 'puntos', 'datos': {'id': '666666666666666666', 'n': 'Nuevo', 'ev': '600', 'puntos': -100, 'motivo': 'x'}},
             {'id': 'am-pts0000003', 'tipo': 'puntos', 'datos': {'id': '555555555555555555', 'n': 'GHV', 'ev': 999, 'puntos': 5, 'motivo': 'x'}},
             {'id': 'am-pts0000004', 'tipo': 'puntos', 'datos': {'id': '555555555555555555', 'n': 'GHV', 'ev': 593, 'puntos': 0, 'motivo': 'x'}},
             {'id': 'am-pts0000005', 'tipo': 'puntos', 'datos': {'id': '555555555555555555', 'n': 'GHV', 'ev': 593, 'puntos': 20001, 'motivo': 'x'}},
             {'id': 'am-pts0000006', 'tipo': 'puntos', 'datos': {'id': '555555555555555555', 'n': 'GHV', 'ev': 'mil', 'puntos': 5, 'motivo': 'x'}}]
        antes = EJ.crudas('Resultados', base=tmpb)
        with contextlib.redirect_stdout(io.StringIO()):
            e0 = correr(P[:1], c(False))
        ok(e0['am-pts0000001']['estado'] == 'aplicado' and EJ.crudas('Resultados', base=tmpb) == antes,
           'puntos de Temporada sin --aplicar: dice qué haría y no escribe')
        with contextlib.redirect_stdout(io.StringIO()):
            e = correr(P, c())
        fs = EJ.crudas('Resultados', base=tmpb)
        aj = [f for f in fs if AJ.es_ajuste(f)]
        ok(e['am-pts0000001']['estado'] == 'aplicado' and fs[4] == [593, '08/11', 'FFA', '16+', 'GHV🇨🇷', 'cr', 'Ajuste', 312, '', 312,
                                                                    'A mano: %s (Dlx, 01/12/2026) · am-pts0000001' % motivo]
           and fs[:4] == res[:4] and fs[5][0] == 600,
           'GHV +312 en la #593: una fila «Ajuste» detrás de su evento, con su nombre y país de los resultados, sin MW, el motivo y el id en la nota', fs[4])
        ok(e['am-pts0000002']['estado'] == 'aplicado' and aj[-1][4:8] == ['Nuevo', 'mx', 'Ajuste', -100] and fs[-1] == aj[-1],
           'restar también, y quien no tiene resultados toma el nombre y el país de la Lista', aj[-1])
        ok(e['am-pts0000003']['error'] == 'el evento #999 no tiene resultados en esta temporada'
           and e['am-pts0000004']['error'] == e['am-pts0000005']['error'] == 'los puntos van de -20000 a 20000, y no 0'
           and e['am-pts0000006']['error'] == 'el evento y los puntos tienen que ser números' and len(aj) == 2,
           'los errores, en palabras: evento sin resultados, 0 o de más, y lo que no es un número', {k: v['error'] for k, v in e.items()})
        # 🔁 una vez: otra vuelta, y otra sin los hechos (el runner murió antes de commitearlos)
        with contextlib.redirect_stdout(io.StringIO()):
            correr(P[:2], c())
            os.remove(os.path.join(dat, HECHOS))
            e2 = correr(P[:2], c())
        ok(EJ.crudas('Resultados', base=tmpb) == fs and all(v['estado'] == 'aplicado' for v in e2.values()),
           'el ajuste se escribe UNA vez: ni en la vuelta siguiente ni sin los hechos (el id está en la fila)')
        # ♻️ la #593 se vuelve a leer por el camino de verdad (`resultados.reescribir()`, el de procesar_entrada y el recálculo)
        import resultados as RES
        EJ.base_para_escribir = lambda hoja, del_sheet, base=tmpb: orig[0](hoja, del_sheet, base=tmpb)
        EJ.al_escribir = lambda hoja, cabecera, filas, base=tmpb: orig[1](hoja, cabecera, filas, base=tmpb)
        h = EJ.HojaLocal('Resultados', base=tmpb)
        nuevas = [list(f) for f in e593] + [[593, '08/11', 'FFA', '16+', 'Six', 'ar', 'Cuartos', 1250, '', 1250]]
        with contextlib.redirect_stdout(io.StringIO()):
            RES.reescribir(h, [593], nuevas)
            RES.reescribir(h, [593], nuevas)
        fr = EJ.crudas('Resultados', base=tmpb)
        ev593 = [f for f in fr if f[0] == 593]
        ok(ev593[:3] == nuevas and len(ev593) == 4 and ev593[3] == fs[4] and len([f for f in fr if AJ.es_ajuste(f)]) == 2,
           'volver a leer la #593 (dos veces) deja sus filas nuevas y el ajuste detrás, una sola vez', ev593)
        with contextlib.redirect_stdout(io.StringIO()):
            RES.reescribir(h, [593], [], sacar_ajustes=True)
        ok(not [f for f in EJ.crudas('Resultados', base=tmpb) if f[0] == 593], 'el evento que «no cuenta» se lleva su ajuste')
        EJ.base_para_escribir, EJ.al_escribir = orig
        # 📊 cuenta como puntos y no como evento
        import rankings as RK
        ag = RK.agregar(fr, [], instantes={})
        g = ag.get(RK.canon('GHV🇨🇷')) or {}
        nu = ag.get(RK.canon('Nuevo')) or {}
        ok(g.get('Puntos') == 2312 and g.get('Ev') == 1 and not g.get('🥇')
           and not any(x[0] == 593 and x[3] == RK.canon('GHV🇨🇷') for x in RK.agregar.filas)
           and nu.get('Puntos') == -100 and nu.get('Ev') == 0,
           'en la Temporada suma los puntos (2.000 + 312) y NO es un evento más: Ev 1, sin podio, fuera de «Volvé»', [g, nu])
        cur = EJ.crudas('Resultados', base=tmpb)
        ok(len([f for f in cur if AJ.es_ajuste(f)]) == 1 and len(EJ.fuente('Resultados', base=tmpb)) == len(cur) - 1
           and len(EJ.fuente('Resultados', base=tmpb, ajustes=True)) == len(cur),
           'los lectores de eventos (`espejo_t1.fuente()`) no lo ven; la Temporada lo pide con `ajustes=True`')
        import competitivo as CO
        ok(CO.crudo(fr) == CO.crudo(AJ.sin_ajustes(fr)), 'el Competitivo no lo ve')
        o = opciones(c())
        ok(o.get('eventos') == [[600, 'X', 'DRA', '10/11'], [593, 'PANDILLAS VOL 3', 'FFA', '08/11'], [495, 'DUPLAS', 'DDF', '21/10']],
           'las opciones traen los eventos, los más nuevos primero', o.get('eventos'))
    finally:
        EJ.base_para_escribir, EJ.al_escribir = orig
        shutil.rmtree(tmpb, ignore_errors=True)


def main():
    a = sys.argv[1:]
    if '--auto' in a:
        return 1 if _self_check() else 0
    return main_ciclo('--aplicar' in a)


if __name__ == '__main__':
    raise SystemExit(main())
