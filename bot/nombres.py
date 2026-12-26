# -*- coding: utf-8 -*-
"""👤 EL RECONOCIMIENTO DE NOMBRES, EN UN SOLO LUGAR.

    python bot/nombres.py "TöKīØ" "l3wito"   a quién reconoce cada uno, y por qué camino
    python bot/nombres.py --auto             el self-check, sin red

Dlx, 18/10/2026: *«asegurate de integrar ese sistema de reconocimiento de nombres en general, no sólo para esos 2
casos»*, y después: *«eso de reconocimiento de palabras como ø creo que lo tiene llaves… ¿por qué no en general?… si
sabés que el texto es algo general, ¿por qué no lo implementás? Asegurate de haber pensado 3 escalones por encima»*.

LO QUE HABÍA: cuatro maneras de reconocer a alguien por lo que está escrito, y cada una sabía una parte:
  · el lector de llaves (`escuchar.plano()`): las letras de fantasía y de otros alfabetos, pero sólo para leer llaves;
  · `rankings.canon()`: los alias de la Lista, con una clave que no pliega la «ø»: «TöKīØ» y «TøKīØ🦠🧠» eran dos;
  · los MES AWARDS (`mes_otros`): la cuenta, el nombre de Discord, partir «LEWITO  FLENNZS»;
  · el organizador de la semana (`multiplicadores`) y la página (`subir_web._orgs()`): cada uno lo suyo.

LOS TRES ESCALONES (cada uno usa el de abajo):
  1 · LA LETRA (`plano`, `plegar`, `clave`). Cualquier forma de escribir la misma letra es la misma letra: negritas
      matemáticas (𝐋𝐄𝐖𝐈𝐓𝐎), ancho completo (ＬＥＷＩＴＯ), cuadraditos y circulitos (🄻🄴🅆🄸🅃🄾), versalitas (ʟᴇᴡɪᴛᴏ), cheroqui, el
      cirílico y el griego que imitan latinas, el tachado que se pega, las tildes, y las letras que NFKD no desarma
      (ø, đ, ł, ß, æ, œ, ı, þ, ð, ħ, ŧ). `clave()` es la identidad de un texto: la usan todos.
  2 · EL NOMBRE (`limpio`, `partir`, `es_nombre`). Lo que se lee como nombre —sin banderas, emojis, menciones, el tema
      del apodo entre corchetes ni la numeración de la plantilla— y de a uno: «A / B», «A, B», «A + B», «A & B»,
      «A y B», «A  B» (las banderas que separaban). Y lo que NO es una persona: «yo» sin su cuenta, «staff», «todos»,
      «CUPOS: 16», un número suelto, el nombre del mismo evento.
  3 · LA PERSONA (`Reconocer`). De lo escrito (y su cuenta, si se sabe) al nombre de la Lista, por este orden y
      diciendo por qué: la CUENTA (el padrón) · el nombre EXACTO de la Lista · su ALIAS (`datos/akas.json`, lo que
      decidió Dlx) · su nombre de DISCORD (usuario, visible o apodo, de `.cache/apodos_discord.json`, que deja el paso 1b)
      · y al final los NÚMEROS LEÍDOS COMO LETRAS («l3wito» → «lewito»), sólo si da UNA persona.

Y LO QUE VIENE, que es por qué está armado así: un servidor nuevo con otra fuente de letras entra por el escalón 1 sin
tocar nada más (y si es un alfabeto que no está, se suma a `PARECIDAS` y lo toman las llaves, la página y todo esto);
alguien que se cambia el apodo sigue siendo él por su cuenta; dos personas con el mismo nombre no se juntan por un
parecido —sin cuenta, el último paso exige una sola persona—.

⚠️ NO INTERPRETA IDENTIDADES (CLAUDE.md: «la identidad no se interpreta»). Reconoce lo DECLARADO —la cuenta, la Lista,
los alias de Dlx, el nombre de Discord de esa cuenta— y la MISMA escritura. Nada de parecidos: «Joel» no es «Joe».
"""
import io
import json
import os
import re
import sys
import unicodedata

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)

# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# 1 · LA LETRA
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
#: 🌲 LAS LETRAS PARECIDAS DE OTROS ALFABETOS, pasadas a las latinas que imitan: pares «rara → latina» en una sola
#: cadena. ⚠️ LA MISMA CADENA vive en `bot/paginas/llave_vivo.js` y en `bot/avisos.js` (`PARECIDAS`), y el self-check
#: se pone rojo si alguna difiere. Ver `plano()`.
PARECIDAS = 'ᎠDᎡRᎢTᎥiᎩYᎪAᎫJᎬEᎯAᎳWᎶGᎷMᎸFᎻHᎾOᏀGᏁNᏂhᏃZᏆIᏌUᏏbᏒRᏔWᏕSᏙVᏚSᏞLᏟCᏢPᏦKᏫOᏳGᏴBᏵGᴀAʙBᴄCᴅDᴇEꜰFɢGʜHɪIᴊJᴋKʟLᴍMɴNᴏOᴘPǫQʀRꜱSᴛTᴜUᴠVᴡWʏYᴢZᗩAᗅAᗷBᑕCᗪDᗞDᗴEᖴFᕼHᒍJᒪLᗰMᑎNᑭPᑫQᖇRᔕSᑌUᐯVᗯW᙭XᘔZꓐBꓑPꓓDꓔTꓖGꓗKꓙJꓚCꓜZꓝFꓟMꓠNꓡLꓢSꓣRꓦVꓧHꓪWꓫXꓬYꓮAꓰEꓲIꓳOꓴUАAВBСCЕEЁEНHІIЈJКKМMОOРPЅSТTХXУYҮYИNЯRШWДAЭEаaеeоoрpсcуyхxіiјjѕsԁdԛqԝwӄkиnяrΑAΒBΕEΖZΗHΙIΚKΜMΝNΟOΡPΤTΥYΧXΛAΔAΣEΞEΘOϴOοoνvαaιiκkτtυuϲcϳjβBεeηnρpωwօoսuռnցgզqքpաwհhոnՈUՕOԼLƈcɖdɛeʄfɠgɦhɨiʝjʍmʊuʋvʐzȶt'
_PARECIDAS = {PARECIDAS[i]: PARECIDAS[i + 1] for i in range(0, len(PARECIDAS), 2)}
#: las letras «negativas» (🅾🅲🆃) de a DOS o más: una sola es un emoji (🅰️, 🅱️)
_NEGATIVAS = re.compile('[\U0001F150-\U0001F169\U0001F170-\U0001F189](?:\ufe0f?[\U0001F150-\U0001F169\U0001F170-\U0001F189])+')
#: el tachado, el subrayado y la barra que se le pegan a cada letra («O̶C̶T̶A̶V̶O̶S̶»)
_ADORNOS = re.compile('[\u0305\u0332-\u0338\u033f]')


def _negativas(m):
    return ''.join(chr(0x41 + ord(c) - (0x1F170 if ord(c) >= 0x1F170 else 0x1F150))
                   for c in m.group(0) if c != '\ufe0f')


def _letra(c):
    o = ord(c)
    if 0x1D400 <= o <= 0x1D7FF or 0xFF01 <= o <= 0xFF5E or 0x1F130 <= o <= 0x1F149 or 0x24B6 <= o <= 0x24E9:
        return unicodedata.normalize('NFKD', c)
    if 0xAB70 <= o <= 0xABBF or 0x13F8 <= o <= 0x13FD:
        c = c.upper()
    return _PARECIDAS.get(c, c)


def plano(texto):
    """El texto con las letras «de fantasía» pasadas a letras comunes.

    🔴 `𝐕𝐒` NO ES `VS` PARA UNA REGEX. Los organizadores decoran con el
    bloque de símbolos alfanuméricos matemáticos (U+1D400…U+1D7FF) —el
    ejemplo de la propia guía, §9.4, trae `𝐕𝐒`— y con letras de ancho
    completo. Sin esto una llave escrita así no tiene separadores ni
    encabezados: no se detecta, y no falla nada.

    ⚠️ SÓLO ESOS BLOQUES. NFKD sobre todo el texto también desarmaría
    tildes y banderas, que el resto del lector sabe leer tal como vienen.
    Es la misma trampa que los roles `𝐑𝐚𝐧𝐠𝐨 𝐒𝐒𝐒` de Discord (ver CLAUDE.md).

    🏛️ Y LAS LETRAS EN CUADRADITOS Y EN CIRCULITOS (la ACADEMIA, 04/10/2026): la RED
    BULL CREW CHILE escribe sus rondas `🄾🄲🅃🄰🅅🄾🅂` (U+1F130…U+1F149) y sin esto la
    llave no tenía ni una ronda. Los «negativos» (`🅰`, `🅾`) sólo de a dos o más (`🅾🅲🆃`): uno solo es un emoji.

    🌲 Y LAS LETRAS PARECIDAS DE OTROS ALFABETOS (EL BOSQUE DE ARTEMISA, Snake Rap, 12/10/2026). GP escribió sus
    rondas en letras CHEROQUI —`ᎾᏟᎢᎪᏙᎾᏚ`, `ᏟᏌᎪᎡᎢᎾᏚ`, `ᏚᎬᎷᏆᎸᏆᏁᎪᏞ`, `ᎸᏆᏁᎪᏞ`—, que NFKD no toca porque no son
    variantes de las latinas: son otro alfabeto que se les parece. La llave no tenía ninguna ronda, así que no era
    una llave: ni la página en vivo, ni el ciclo, ni el aviso de «no pude leer una llave» la vieron, con 25 anotados
    jugando. Dlx: *«asegurate de prevenir este tipo de cosas para el futuro»*. Por eso no es sólo el cheroqui:
    `PARECIDAS` trae los alfabetos que usan los generadores de letras de fantasía —cheroqui, versalitas (`ᴏᴄᴛᴀᴠᴏs`),
    sílabas canadienses (`ᗩᗷᑕᗪ`), lisu, y el cirílico, el griego y el armenio que se usan como latinos (`ΛИЯ`)—, y
    el tachado o subrayado que se le pega a cada letra se va. ⚠️ Sólo letras que IMITAN una latina: las que no se
    parecen a ninguna quedan como vinieron. Y la segunda red, por si mañana es otra cosa: `_rondas_por_forma()`.
    """
    if not texto:
        return texto or ''
    texto = _ADORNOS.sub('', _NEGATIVAS.sub(_negativas, texto))
    return ''.join(_letra(c) for c in texto)

#: 🔤 LAS LETRAS QUE NFKD NO DESARMA: no son una latina con un adorno sino otra letra, así que «TöKīØ» (con ö) y
#: «TøKīØ» (con ø) daban claves distintas siendo la misma persona (medido el 18/10/2026 en el organizador de la semana)
PLEGAR = {'ø': 'o', 'Ø': 'O', 'đ': 'd', 'Đ': 'D', 'ł': 'l', 'Ł': 'L', 'ß': 'ss', 'ẞ': 'SS', 'æ': 'ae', 'Æ': 'AE',
          'œ': 'oe', 'Œ': 'OE', 'ı': 'i', 'þ': 'th', 'Þ': 'TH', 'ð': 'd', 'Ð': 'D', 'ħ': 'h', 'Ħ': 'H', 'ŧ': 't',
          'Ŧ': 'T', 'ŀ': 'l', 'Ŀ': 'L', 'ĸ': 'k', 'ƒ': 'f'}
_PLEGAR = str.maketrans(PLEGAR)
_EMOJI_DC = re.compile(r'<a?:\w+:\d+>')
_MENCION = re.compile(r'<[@#][!&]?\d+>|@everyone|@here')
_BANDERAS = re.compile('[\U0001F1E6-\U0001F1FF]')
#: los números leídos como letras, sólo para el último paso (`Reconocer`)
_LEET = str.maketrans('013457', 'oieast')


def plegar(s):
    """Las letras que NFKD no desarma, a la latina que son («ø» → «o»)."""
    return str(s or '').translate(_PLEGAR)


def clave(s):
    """🔑 LA IDENTIDAD DE UN TEXTO: la misma para todas sus formas de escribirse. Letras y números en minúscula, sin
    tildes, sin fantasía, sin emojis de Discord ni menciones. «𝐓ö𝐊ī𝐎» → «tokio», «TøKīØ🦠🧠» → «tokio»."""
    s = _MENCION.sub('', _EMOJI_DC.sub('', str(s or '')))
    s = unicodedata.normalize('NFKD', plegar(plano(s)))
    return ''.join(c for c in s if c.isalnum() and not unicodedata.combining(c)).lower()


def leet(k):
    """Una clave con los números leídos como letras («l3wito» → «lewito»): sólo para el último paso de `Reconocer`."""
    return str(k or '').translate(_LEET)


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# 2 · EL NOMBRE
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
#: lo que se escribe donde va un nombre y no es una persona
NO_ES = frozenset(('yo', 'nosotros', 'staff', 'admin', 'admins', 'mods', 'moderadores', 'ustedes', 'todos', 'todas',
                   'publico', 'el publico', 'chat', 'el chat', 'votacion', 'la gente', 'nadie', 'tbd', 'por confirmar',
                   'a confirmar', 'invitados', 'invitado', 'everyone', 'here', 'organizador', 'organizadores', 'jurado',
                   'jurados', 'host', 'dj', 'tú', 'tu', 'equipo', 'directiva', 'la directiva'))


def limpio(s):
    """Un nombre como se lee: sin banderas ni emojis ni adornos, con las letras de fantasía pasadas a comunes
    («l3wito🇦🇷» → «l3wito», «💿 𝐋𝐄𝐖𝐈𝐓𝐎» → «LEWITO», «Flennzs | ⛩️» → «Flennzs», «17 | Velatz» → «Velatz»,
    «Natsuki [Uma Cryu]» → «Natsuki»). `''` si no queda nada que se lea, o si es algo de `NO_ES`."""
    s = _MENCION.sub(' ', _EMOJI_DC.sub(' ', str(s or '')))
    s = plano(s)
    # lo de entre corchetes es el tema del apodo («Natsuki [Uma Cryu]»)
    while '[' in s and ']' in s.split('[', 1)[1]:
        a, b = s.split('[', 1)
        s = a + ' ' + b.split(']', 1)[1]
    # sólo letras latinas y números: lo de otros alfabetos que no imita una latina es adorno («ཐ NeisMCཋ»)
    out = ''.join(c if ((c.isalnum() and (c.isascii() or unicodedata.name(c, '').startswith('LATIN')))
                        or c in " .'_-") else ' ' for c in s)
    out = ' '.join(out.split()).strip(' .-_')
    # la numeración de la plantilla adelante («17 Velatz», «1. Ana»)
    p = out.split(' ', 1)
    if len(p) == 2 and p[0].isdigit() and len(p[0]) <= 3:
        out = p[1]
    out = '' if out.lower() in NO_ES else out
    return out if sum(c.isalnum() for c in out) >= 2 else ''


#: lo que separa dos nombres en un mismo renglón
#: («@nc02467 @gocho444.», 20/12/2026: dos menciones escritas con un solo espacio son dos personas)
_SEP = re.compile(r'\s{2,}|\s*[,/|&+;]\s*|\s+(?:y|e|and)\s+|\s+(?=@)', re.I)


def partir(s):
    """Los nombres de un renglón, de a uno: «A / B», «A, B», «A + B», «A & B», «A y B», y «A  B» (al sacar las
    banderas que los separaban: «LEWITO 🇨🇱 FLENNZS 🇨🇱» salía nominado como UNA persona, 18/10/2026)."""
    s = _BANDERAS.sub('  ', _EMOJI_DC.sub('  ', str(s or '')))
    return [x.strip() for x in _SEP.split(s) if x and x.strip()]


def es_nombre(texto):
    """¿Lo escrito puede ser una persona? No si es «CUPOS: 16» (un campo del anuncio), una mención rota, sólo números o
    algo de `NO_ES`."""
    t = str(texto or '')
    if ':' in _EMOJI_DC.sub('', t) or '>' in _MENCION.sub('', _EMOJI_DC.sub('', t)) or 'ORGANIZ' in t.upper():
        return False
    n = limpio(t)
    return bool(n) and any(c.isalpha() for c in n)


def del_evento(texto, evento):
    """¿Es el nombre del evento y no una persona? («COPA LIGA» en el anuncio de la «COPA LIGA VOL 2»)"""
    k, e = clave(texto), clave(evento)
    return bool(k and e) and (k == e or (len(k) >= 8 and k in e))


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# 3 · LA PERSONA
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
def _leer(*p):
    try:
        with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


class Reconocer:
    """De lo escrito (y su cuenta) al nombre de la Lista. `quien()` dice a quién y por qué; `nombre()` lo mismo, o el
    nombre limpio si no es nadie de la Lista; `de_anuncio()`, los organizadores de un anuncio, de a uno.

    Se arma con `Reconocer.desde_datos()` (el padrón, los alias y los nombres de Discord del paso 1b) o a mano, para
    las pruebas: `Reconocer(padron=[{raw, discord_id}], alias={alias: nombre}, discord={id: [nombres]})`."""

    def __init__(self, padron=None, alias=None, discord=None):
        self.did = {}
        self.lista = {}
        multi = set()
        for p in padron or []:
            raw = p.get('raw') or p.get('Rapero') or p.get('Nombre')
            if not raw:
                continue
            if p.get('discord_id'):
                self.did[str(p['discord_id'])] = raw
            for n in (p.get('raw'), p.get('Rapero'), p.get('Nombre')):
                k = clave(n)
                if k:
                    if k in self.lista and self.lista[k] != raw:
                        multi.add(k)
                    self.lista.setdefault(k, raw)
        # una escritura que es de DOS personas de la Lista no es de ninguna (sin cuenta, no se elige)
        for k in multi:
            self.lista.pop(k, None)
        self.alias = {clave(a): b for a, b in (alias or {}).items() if clave(a) and b}
        # 🔴 LOS NOMBRES DE DISCORD, FUERTES Y DÉBILES (pasada del 19/10/2026). El usuario (el último de la lista: `@algo`)
        # es único en Discord y vale siempre. El apodo y el nombre visible son de cualquiera: «Max» era DKT y «Adrian» era
        # Nairda, y un recién llegado con ese nombre se llevaba lo de otro. Valen sólo si dicen algo: 7 letras o más, o
        # con números («lilgosu», «number9408» sí; «max», «adrian», «ezeee» no)
        self.dc = {}
        for did, ns in (discord or {}).items():
            raw = self.did.get(str(did))
            if not raw:
                continue
            ns = [n for n in (ns or []) if n]
            for j, n in enumerate(ns):
                k = clave(n)
                usuario = j == len(ns) - 1
                if len(k) >= 3 and (usuario or len(k) >= 7 or any(ch.isdigit() for ch in k)):
                    self.dc.setdefault(k, set()).add(raw)
        self.leets = {}
        for k, raw in self.lista.items():
            self.leets.setdefault(leet(k), set()).add(raw)

    @classmethod
    def desde_datos(cls):
        pad = _leer('datos', 'padron.json') or []
        ak = (_leer('datos', 'akas.json') or {}).get('alias') or {}
        dc = (_leer('.cache', 'apodos_discord.json') or {}).get('nombres') or {}
        return cls(pad if isinstance(pad, list) else [], ak, dc)

    def _por_alias(self, k):
        vis = set()
        while k in self.alias and k not in vis:
            vis.add(k)
            k = clave(self.alias[k])
        return self.lista.get(k) if vis else None

    def quien(self, texto, did='', evento=''):
        """`(nombre de la Lista, por qué)` —por qué: 'cuenta', 'lista', 'alias', 'discord', 'numeros'— o `('', '')`."""
        if did and str(did) in self.did:
            return self.did[str(did)], 'cuenta'
        # 🔢 EL QUE SE LLAMA COMO UN NÚMERO (26/12/2026): «1200» y «23» no pasaban `es_nombre()` (sin letras no es un nombre) y a
        # «19 FLEIVA WACK» `limpio()` le sacaba el 19 como si fuera la numeración de la plantilla. Los tres están en la Lista.
        # Sólo si lo escrito ENTERO es alguien: «17 | Velatz» y «CUPOS: 16» siguen como siempre
        n = clave(texto)
        if len(n) >= 2 and n[0].isdigit() and ':' not in _EMOJI_DC.sub('', str(texto or '')) and not (
                evento and del_evento(texto, evento)):
            a = self._por_alias(n)
            if a or n in self.lista:
                return (a, 'alias') if a else (self.lista[n], 'lista')
        if not es_nombre(texto) or (evento and del_evento(texto, evento)):
            return '', ''
        k = clave(limpio(texto))
        if not k:
            return '', ''
        # 🔴 el alias declarado ANTES que la Lista (pasada del 19/10/2026): «Over» está en la Lista como fila suelta y su
        # alias dice Mr Still Ballin, que es lo que dice `canon()` del ranking
        a = self._por_alias(k)
        if a:
            return a, 'alias'
        if k in self.lista:
            return self.lista[k], 'lista'
        d = self.dc.get(k) or set()
        if len(d) == 1:
            return next(iter(d)), 'discord'
        # 🔴 los números como letras, sólo si lo ESCRITO trae números (pasada del 19/10/2026): «l3wito» es LEWITO, pero
        # «Gabo» no es G4B0 ni «Ti» es 71
        if any(ch.isdigit() for ch in k):
            lt = self.leets.get(leet(k)) or set()
            if len(lt) == 1:
                return next(iter(lt)), 'numeros'
        return '', ''

    def nombre(self, texto, did='', evento=''):
        """El nombre de la Lista, o el limpio si no es nadie de la Lista; `''` si no es una persona.

        🔴 Sin lo que se le pegó adelante (pasada del 19/10/2026): «️: SHADOW» —el selector de un emoji y los dos puntos de
        la etiqueta— no pasaba `es_nombre()` por los dos puntos, y el organizador se perdía. Sólo adelante: «CUPOS: 16»
        sigue sin ser nadie."""
        texto = re.sub(r'^[\W_]+', '', str(texto or ''))
        q, _por = self.quien(texto, did, evento)
        if q:
            return q
        if not es_nombre(texto) or (evento and del_evento(texto, evento)):
            return ''
        return limpio(texto)

    def de_anuncio(self, a):
        """Los organizadores de un anuncio, de a uno y con su nombre de la Lista (`orgs` con su cuenta si el anuncio la
        trae, ver `anuncios.organizadores()`; si no, el texto de `organizador` partido). Sin repetir."""
        crudos = [(o.get('n'), o.get('id')) for o in (a.get('orgs') or []) if isinstance(o, dict)]
        out = []
        for n, did in crudos or [(x, '') for x in partir(a.get('organizador'))]:
            x = self.nombre(n, did, a.get('nombre') or '')
            if x and clave(x) not in {clave(y) for y in out}:
                out.append(x)
        # 🔴 si de los de a uno no quedó nadie, el texto de «Organiza:» (pasada del 19/10/2026): antes se perdía
        if not out and crudos:
            for n in partir(a.get('organizador')):
                x = self.nombre(n, '', a.get('nombre') or '')
                if x and clave(x) not in {clave(y) for y in out}:
                    out.append(x)
        return out


_UNO = None


def reconocer():
    """El de `desde_datos()`, armado una vez por corrida."""
    global _UNO
    if _UNO is None:
        _UNO = Reconocer.desde_datos()
    return _UNO


# ── self-check ───────────────────────────────────────────────────────────────────────────────────────────────────────


# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# 4 · CUÁL DE LOS QUE YA ESTÁN (19/12/2026)
# ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
# Dlx: «que los detectores de las ligas tengan el conocimiento que tiene la detección de las llaves». Las dos lecturas se
# hacen la misma pregunta —¿este nombre escrito distinto es uno de los que YA están en esta llave, o en esta batalla?— y cada
# una tenía su respuesta: el lector de llaves, `una_letra()` y `grafia_cerca()`; el de ligas, cuatro maneras de buscar cuál de
# los dos. ⚠️ Esto NO reconoce a nadie de la Lista (eso es el escalón 3, sin parecidos): elige entre pocos que ya están.

#: el principio del nombre y el nombre con una letra cambiada, desde cuántas letras. Ver `grafia_cerca()`
GRAFIA_PREFIJO = 5
GRAFIA_LETRA = 5
#: el parecido para elegir entre los DOS de una batalla, y cuánto tiene que sacarle al otro
DOS_PISO, DOS_MARGEN = 0.8, 0.15


def una_letra(a, b):
    """¿`a` y `b` difieren en UNA letra: agregada, sacada, cambiada o dos seguidas dadas vuelta? (`decidir._letras()`)"""
    if a == b or abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        d = [i for i in range(len(a)) if a[i] != b[i]]
        return len(d) == 1 or (len(d) == 2 and d[1] == d[0] + 1 and a[d[0]] == b[d[1]] and a[d[1]] == b[d[0]])
    corto, largo = sorted((a, b), key=len)
    return any(largo[:i] + largo[i + 1:] == corto for i in range(len(largo)))


def grafia_cerca(k, t):
    """`'prefijo'`, `'una letra'` o `None`: ¿el nombre de la llave `k` es una grafía corta o con una letra cambiada de
    `t`? Los dos ya normalizados (`escuchar.norm()`).

    ⚠️ EL CORTO ES EL DE LA LLAVE, NUNCA AL REVÉS: la llave abrevia («OJITOS» de «Ojitos melancólicos», «LOBO E.» de
    «Lobo Estepario»). Al revés, un renglón roto se volvía alguien: en DENME MODERADOR LPM (URBF, 28/09) la semi dice
    «Prosu velatz player erian 7», cinco nombres pegados, y como empieza con «prosu» le daba a Prosu el triple de
    cuartos que jugó con Velatz y Player. «LANCER L» contra el alias «Lancer» es una letra de más, no un prefijo."""
    if not k or not t or k == t:
        return None
    if GRAFIA_PREFIJO <= len(k) < len(t) and t.startswith(k):
        return 'prefijo'
    if min(len(k), len(t)) >= GRAFIA_LETRA and una_letra(k, t):
        return 'una letra'
    return None


def cual_de_dos(k, ka, kb):
    """`'a'`, `'b'` o `None`: ¿cuál de los dos de una batalla es `k`, escrito parecido? Las tres claves ya sin adornos. Uno de
    los dos tiene que parecerse claramente y el otro no: «LIZENNIN» de LIZZENIN contra LAST (LKR), «AL FIN PAPA» de AFIN PAPA
    (FMS Ceuta), «KEIDER» de JEIXDER contra nadie que se le parezca. ⚠️ Su gemela, en `bot/paginas/llave_vivo.js`
    (`cualDeDos()`), la usa `bot/ligas_vivo.js`."""
    import difflib
    if not k or not ka or not kb or ka == kb:
        return None
    ra, rb = (difflib.SequenceMatcher(None, k, x).ratio() for x in (ka, kb))
    if max(ra, rb) < DOS_PISO or abs(ra - rb) < DOS_MARGEN:
        return None
    return 'a' if ra > rb else 'b'


def misma_grafia(nombres, conoce, clave_de=None):
    """`{escrito: el de la lista de al lado}`: en un grupo que se conoce —una liga, una llave—, el nombre que NADIE conoce y es la
    grafía cerca (`grafia_cerca()`) de UNO SOLO de los que sí: «TOKYO» en la liga de TOKIO, «LIZZENIN» en la de LIZENNIN.
    `conoce(nombre)`: ¿es alguien de la Lista? ⚠️ Entre dos que se conocen no junta nunca: GUTI y GUTY son dos cuentas. Y si
    calza con dos, con ninguno. Pura."""
    k = clave_de or clave
    si = {}
    for n in nombres:
        if k(n) and conoce(n):
            si.setdefault(k(n), n)
    out = {}
    for n in nombres:
        if not k(n) or k(n) in si or conoce(n):
            continue
        cs = [t for t in si if grafia_cerca(k(n), t) or una_letra(k(n), t) and min(len(k(n)), len(t)) >= GRAFIA_LETRA]
        if len(cs) == 1:
            out[n] = si[cs[0]]
    return out


# ── 🧩 EL CASILLERO SIN LLENAR NO ES NADIE ───────────────────────────────────────────────────────────────────────────
# «Ganador semifinal 1» salió campeón en el Salón de la fama (WOF, #795, 14/12/2026), y el 19/12 el bot le preguntó al
# organizador de la COMPE DE FREESTYLE (WOF) por «Ganador 🆚 Ganador». La lista de abajo es la MEDIDA sobre las 377 llaves
# guardadas más las cargadas y lo decidido: «Ganador», «Ganador 5», «Ganador batalla 4», «Ganador semifinal 1», «Ganador
# Semi 2», «ganador de la otra previa», «ganador de la ronda previa», «LLAVE 1», «SEMI 1», «SF1», «FINAL», «Por definir» y
# «MC1»… «MC12» (dos plantillas de Urban). ⚠️ Su gemela es `esCasillero()` de `bot/paginas/llave_vivo.js`.

_CAS_RONDA = r'(?:semi ?final(?:es)?|semis?|cuartos?|octavos?|dieciseisavos?|final(?:es)?|batallas?|bat|llaves?|match|cruces?|duelos?|rondas?|previas?|grupos?)'
#: «Ganador SF1» (WOF, #841, 25/12/2026): la sigla pegada al número
_CAS_NUM = r'(?:(?:sf|qf) ?\d{1,2}|\d{1,2}|un[oa]|dos|tres|cuatro|cinco|seis|siete|ocho|primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|sext[oa]|septim[oa]|octav[oa]|[a-h])'
#: «Ganador…», «Perdedor…», «Winner…» y sólo palabras de casillero detrás: «Ganador Kairon» no lo es, es Kairon
CASILLERO_DE = re.compile(r'^(?:el |la |los |las )?(?P<q>ganador(?:es|as|a)?|winners?|vencedor(?:es|as|a)?|clasificad[oa]s?|perdedor(?:es|as|a)?|losers?)'
                          r'(?P<r>(?: (?:de|del|la|el|los|las|otr[oa]|anterior|pasada|n|no|num|nro|' + _CAS_RONDA + '|' + _CAS_NUM + r'))*) ?$')
#: el casillero dicho sólo con su batalla: «SEMI 1», «LLAVE 3», «SF2», «Final». «Cuartos» sin número, no: es un título
CASILLERO_COD = re.compile(r'^(?:(?:semi ?final|semis?|llave|batalla|cruce|match|duelo|cuartos?|octavos?)(?: de final)? ?\d{1,2}|(?:sf|qf) ?\d{1,2}|(?:gran )?final)$')
CASILLERO_VACIO = re.compile(r'^(?:(?:por|a|sin) (?:definir|confirmar|verse)|no se sabe|tbd|tba|tbc|pendiente|rival(?: por definir)?|\?+)$')
#: el cupo de una plantilla: «MC1», «G2», «W1», «Participante 3». ⚠️ SÓLO SI HAY OTRO IGUAL EN SU RONDA (`codigos_de_ronda()`):
#: en la Lista hay un «g8», un «AL3», un «DG4», un «SK8» y un «J19», y son personas
CASILLERO_CUPO = re.compile(r'^(mc|g|w|l|p|participante|raper[oa]|jugador|competidor|cupo|finalista|semifinalista) ?(\d{1,2})$')


def llano(s):
    """El lado sin banderas, emojis, tildes ni puntuación, en minúsculas y con espacios simples. Pura."""
    t = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9? ]', ' ', t)).strip()


def es_casillero(lado):
    """¿Es un casillero sin llenar y no una persona? «Ganador», «Ganador semifinal 1», «Perdedor de la batalla 2», «SF1»,
    «Por definir». Con bandera es alguien: nadie le pone país a un casillero. Pura."""
    if re.search('[\U0001F1E6-\U0001F1FF]', str(lado or '')):
        return False
    p = llano(lado)
    return bool(p) and bool(CASILLERO_DE.match(p) or CASILLERO_COD.match(p) or CASILLERO_VACIO.match(p))


def codigos_de_ronda(lados):
    """Los cupos de plantilla de UNA ronda («MC1» y «MC2», «G1» y «G2»), normalizados con `llano()`: los que comparten las
    letras con otro de la misma ronda y número distinto, sin bandera. Uno solo («g8») es una persona. Pura."""
    grupos = {}
    for x in lados:
        if re.search('[\U0001F1E6-\U0001F1FF]', str(x or '')):
            continue
        m = CASILLERO_CUPO.match(llano(x))
        if m:
            grupos.setdefault(m.group(1), {}).setdefault(m.group(2), llano(x))
    return {v for g in grupos.values() if len(g) > 1 for v in g.values()}


def a_que_apunta(lado):
    """`(ronda, número, es el perdedor)` de un casillero: «Ganador semifinal 1» → `('semi', 1, False)`, «Ganador batalla 4» →
    `('', 4, False)`, «SF2» → `('semi', 2, False)`. Sin número, `None`: no dice de cuál batalla viene. Pura."""
    p = llano(lado)
    m, perd = CASILLERO_DE.match(p), False
    if m:
        perd = m.group('q').startswith(('perd', 'los'))
        r = m.group('r') or ''
    elif CASILLERO_COD.match(p) or CASILLERO_CUPO.match(p):
        perd = bool(re.match(r'l ?\d', p))
        r = p
    else:
        return None
    ns = re.findall(r'\d{1,2}', r)
    if not ns:
        pal = [w for w in r.split() if w in _CAS_PALABRA]
        ns = [_CAS_PALABRA[pal[0]]] if len(pal) == 1 else []
    if len(ns) != 1:
        return None
    ronda = ('semi' if re.search(r'\bsemi|\bsf', r) else 'cuart' if re.search(r'\bcuartos?\b|\bqf', r) else
             'octav' if re.search(r'\boctavos?\b', r) else 'dieci' if 'dieciseis' in r else
             'previa' if 'previa' in r or 'grupo' in r else '')
    return None if ronda == 'previa' else (ronda, int(ns[0]), perd)


_CAS_PALABRA = {}
for _i, _ws in enumerate(('uno una primer primero primera', 'dos segundo segunda', 'tres tercer tercero tercera', 'cuatro cuarta',
                          'cinco quinto quinta', 'seis sexto sexta', 'siete septimo septima', 'ocho octava'), 1):
    for _w in _ws.split():
        _CAS_PALABRA[_w] = _i


def ganador_con_nombre(lado):
    """«Ganador kairon 1» → «kairon 1»: el casillero que ya dice quién pasó (WOF, 17/12/2026). `''` si no es eso. Pura."""
    m = re.match(r'^[\W_]*(?:ganador(?:a|es)?|winner)[ \t]+(?=\S)(?![#:])(.*)$', str(lado or ''), re.I | re.S)
    r = m.group(1).strip(' \t*_') if m else ''
    return r if r and not es_casillero(lado) and len(re.sub(r'[^a-z]', '', llano(r))) >= 2 else ''


def _self_check():
    print('\n══ EL RECONOCIMIENTO DE NOMBRES ══\n')
    mal = 0

    def ok(c, q, extra=''):
        nonlocal mal
        mal += not c
        print('   %s %s%s' % ('✅' if c else '🔴', q, ('  ' + extra) if extra and not c else ''))

    # 1 · la letra
    formas = ['TöKīØ', 'TøKīØ🦠🧠', 'tokio', '𝐓𝐨𝐊𝐢𝐎', 'ＴＯＫＩＯ', 'ᴛᴏᴋɪᴏ']
    ok(len({clave(x) for x in formas}) == 1 and clave('TöKīØ') == 'tokio',
       'la misma persona escrita de seis maneras da UNA clave (ö y ø, fantasía, ancho completo, versalitas)',
       str([clave(x) for x in formas]))
    ok(clave('LEWITO <:ar:12> <@99>') == 'lewito' and clave('Ñandú') == 'nandu' and clave('Łukasz') == 'lukasz',
       'sin emojis de Discord ni menciones; las tildes y la ñ se pliegan, la ł también')
    ok(leet(clave('l3wito')) == clave('lewito') and leet('h4ck') == 'hack', 'los números leídos como letras, para el último paso')
    # 2 · el nombre
    ok(limpio('💿 𝐋𝐄𝐖𝐈𝐓𝐎') == 'LEWITO' and limpio('17 | Velatz') == 'Velatz' and limpio('Natsuki [Uma Cryu]') == 'Natsuki'
       and limpio('ཐ NeisMCཋ') == 'NeisMC' and limpio('yo') == '' and limpio('⛩️') == '',
       'el nombre limpio: sin adornos, sin numeración, sin el tema del apodo; «yo» y un emoji no son nadie')
    ok(partir('Lewis/Kravitz/TöKīØ') == ['Lewis', 'Kravitz', 'TöKīØ'] and partir('Elsoolar y tokio') == ['Elsoolar', 'tokio']
       and partir('LEWITO 🇨🇱 FLENNZS 🇨🇱') == ['LEWITO', 'FLENNZS'] and partir('A + B, C & D') == ['A', 'B', 'C', 'D'],
       'de a uno: «/», « y », las banderas que separan, «+», «,» y «&»', str(partir('LEWITO 🇨🇱 FLENNZS 🇨🇱')))
    ok(not es_nombre('CUPOS: 16') and not es_nombre('19') and not es_nombre('<@1> ORGANIZADOR') and es_nombre('Drexx')
       and del_evento('LA COPA DE ORO', 'LA COPA DE ORO VOL 2') and not del_evento('Drexx', 'PROYECTO X'),
       'no son personas: un campo del anuncio, un número, una mención rota, el nombre del evento')
    # 3 · la persona
    R = Reconocer(padron=[{'raw': 'LEWITO', 'discord_id': '1'}, {'raw': 'TøKīØ🦠🧠', 'discord_id': '2'},
                          {'raw': 'Drexx', 'discord_id': '3'}, {'raw': 'Ana', 'discord_id': '4'}, {'raw': 'ANA', 'discord_id': '5'},
                          {'raw': 'Joe', 'discord_id': '6'}],
                  alias={'lewis': 'LEWITO', 'la noche nunca perdona': 'Drexx'},
                  discord={'1': ['l3wito', 'Lewis ⛩️'], '3': ['manuxxx0789_78781']})
    ok(R.quien('x', '3') == ('Drexx', 'cuenta') and R.quien('TöKīØ') == ('TøKīØ🦠🧠', 'lista')
       and R.quien('Lewis') == ('LEWITO', 'alias') and R.quien('l3wito') == ('LEWITO', 'discord')
       and R.quien('LA NOCHE NUNCA PERDONA🇬🇵') == ('Drexx', 'alias') and R.quien('manuxxx0789_78781') == ('Drexx', 'discord'),
       'por la cuenta, la Lista, el alias o el nombre de Discord, y dice por qué', str(R.quien('l3wito')))
    ok(R.quien('L3W1T0') == ('LEWITO', 'numeros') and R.quien('ana') == ('', '') and R.quien('Joel') == ('', '')
       and R.quien('yo') == ('', '') and R.quien('Drexx', evento='DREXX') == ('', ''),
       'los números como letras sólo si da una persona; «ana» es de dos (sin cuenta, nadie); «Joel» no es «Joe»')
    N = Reconocer(padron=[{'raw': '1200'}, {'raw': '23'}, {'raw': '19 FLEIVA WACK'}, {'raw': 'Velatz'}], alias={'0223': 'Velatz'})
    ok([N.quien(x)[0] for x in ('1200🇲🇽', '23 🇨🇴', '19 FLEIVA WACK', '0223', '17 | Velatz', '16', 'CUPOS: 23', '3 Ana')]
       == ['1200', '23', '19 FLEIVA WACK', 'Velatz', 'Velatz', '', '', ''] and N.quien('23', evento='23') == ('', '')
       and N.nombre('1200') == '1200' and N.nombre('16') == '',
       'el que se llama como un número es él; un número que no es nadie sigue sin ser nadie')
    ok(R.de_anuncio({'organizador': 'Lewis/Kravitz/TöKīØ', 'nombre': 'X'}) == ['LEWITO', 'Kravitz', 'TøKīØ🦠🧠']
       and R.de_anuncio({'organizador': 'tokio y TöKīØ', 'nombre': 'X'}) == ['TøKīØ🦠🧠']
       and R.de_anuncio({'orgs': [{'n': 'yo', 'id': '3'}], 'organizador': 'yo'}) == ['Drexx']
       and R.de_anuncio({'organizador': 'CUPOS: 16', 'nombre': 'X'}) == [],
       'los organizadores de un anuncio: de a uno, con su nombre de la Lista, sin repetir; «yo» es quien publicó')
    ok(cual_de_dos('lizennin', 'last', 'lizzenin') == 'b' and cual_de_dos('alfinpapa', 'last', 'afinpapa') == 'b'
       and cual_de_dos('last', 'lasti', 'lastu') is None and cual_de_dos('replica', 'ana', 'bea') is None
       and cual_de_dos('', 'ana', 'bea') is None,
       'cuál de los dos de una batalla: el que se parece claramente; si se parecen los dos, ninguno')
    _c = {'TOKIO', 'GUTI', 'GUTY', 'LAST'}.__contains__
    ok(misma_grafia(['TOKIO', 'TOKYO', 'GUTI', 'GUTY', 'LAST', 'ZAIK'], _c) == {'TOKYO': 'TOKIO'}
       and misma_grafia(['GUTI', 'GUTY', 'GUTU'], _c) == {},
       'en un grupo, la grafía que nadie conoce de uno solo que sí; GUTI y GUTY son dos')
    _si = ['Ganador', 'GANADOR ', 'Ganador 5', 'Ganador batalla 4', 'Ganador semifinal 1', 'Ganador Semi 2', 'Ganador de la 2',
           'ganador de la otra previa', 'ganador de la ronda previa', 'Perdedor de la batalla 2', 'Winner 2', 'Winner match 3',
           'Ganador primera semifinal', 'Ganador grupo A', 'LLAVE 1', 'SEMI 1', 'SF1', 'FINAL', 'Por definir', '???']
    _no = ['Meta', 'Semifinal 1. Meta', 'MC Ganador 2', 'Ganador kairon 1', 'Player (ganador edicion pasada)', 'g8', 'g8🇹🇼', 'AL3', 'DG4',
           'SK8', 'J19', 'Fix 17', 'HN 56', '7', '19', '23 🇨🇴', '71', '29', 'Final Boss', 'Cuarto', 'Octavio', 'Semi 🇦🇷', 'MC1', 'La Llave', 'Rival MC', '']
    ok([x for x in _si if not es_casillero(x)] == [] and [x for x in _no if es_casillero(x)] == [],
       'el casillero sin llenar no es nadie; g8, AL3, DG4, SK8 y J19 son personas',
       str(([x for x in _si if not es_casillero(x)], [x for x in _no if es_casillero(x)])))
    ok(codigos_de_ronda(['MC1', 'MC2', 'Ana']) == {'mc1', 'mc2'} and codigos_de_ronda(['g8', 'Ana', 'Bea', 'AL3']) == set()
       and codigos_de_ronda(['g8🇹🇼', 'G2']) == set(),
       'el cupo de una plantilla (MC1 y MC2), sólo si en su ronda hay otro igual')
    ok(a_que_apunta('Ganador semifinal 1') == ('semi', 1, False) and a_que_apunta('Ganador batalla 4') == ('', 4, False)
       and a_que_apunta('SF2') == ('semi', 2, False) and a_que_apunta('Perdedor semi 2') == ('semi', 2, True)
       and a_que_apunta('Ganador primera semifinal') == ('semi', 1, False) and a_que_apunta('Ganador de la 2') == ('', 2, False)
       and a_que_apunta('Ganador') is None and a_que_apunta('ganador de la otra previa') is None
       and a_que_apunta('Ganador grupo 2') is None and a_que_apunta('Ganador cuarto 3') == ('cuart', 3, False),
       'de qué batalla viene un casillero, si lo dice')
    ok(ganador_con_nombre('Ganador kairon 1') == 'kairon 1' and ganador_con_nombre('Ganador semifinal 1') == ''
       and ganador_con_nombre('Ganador') == '' and ganador_con_nombre('Ganador: Ana') == '', 'el casillero que ya dice quién pasó')
    print('\n   %s\n' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return mal == 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return 0 if _self_check() else 1
    R = reconocer()
    for t in [a for a in sys.argv[1:] if not a.startswith('--')]:
        q, por = R.quien(t)
        print('   %-28s → %s' % (t, ('%s  (%s)' % (q, por)) if q else '— nadie de la Lista (%s)' % (limpio(t) or 'no es un nombre')))
    return 0


if __name__ == '__main__':
    sys.exit(main())
