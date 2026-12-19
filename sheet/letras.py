# -*- coding: utf-8 -*-
"""🔤 LAS LETRAS DE ADORNO SON LETRAS (Dlx, 19/12/2026: «sin importar lo que sea, sabemos que ahí dice Maxie… TøKīØ con letras
especiales, pero el sistema no lo reconoce como Tokio… estas personas son iguales. Asegúrate que el detector general, no solo las
llaves, sepa eso»).

    llano('MΛ𝕏IΞ')   -> 'maxie'      llano('TøKīØ') -> 'tokio'      llano('dulux🖤') -> 'dulux'
    limpio('👤 | MΛ𝕏IΞ') -> 'MAXIE'  el nombre para escribir en la Lista (guarda las mayúsculas y los espacios)

POR QUÉ NO SE CAMBIÓ `norm()`. Esa función es la CLAVE de cada persona (sus tarjetas en R2, su fila en el objeto): cambiarla le
cambiaba la clave a quien ya tiene ø o ł en el nombre. `llano()` es una segunda mirada: se usa cuando la de siempre no encontró a
nadie, y sólo si señala a UNA persona (`unico()`).

QUÉ TRADUCE: los alfabetos de fantasía (𝕏, 𝓐, ⓐ, ﹫: NFKD), los acentos, las letras latinas raras (ø, ł, đ, ŧ, ə), y las griegas,
cirílicas y símbolos que se usan por su FORMA (Λ = A, Ξ = E, Σ = E, И = N). ⚠️ Por su forma y no por su sonido: «ΣΚΙΑ» es SKIA
escrito en griego de verdad. Una palabra TODA griega o cirílica se lee por sonido; mezclada con latinas, por forma.
Los números no se tocan: «R3D» no es «RED» (esas parejas se parecen, pero también son dos personas distintas)."""
import re
import sys
import unicodedata

#: por la FORMA, cuando hay letras latinas al lado
FORMA = {
    'Λ': 'A', 'λ': 'a', 'Δ': 'A', '∆': 'A', 'Ξ': 'E', 'ξ': 'e', 'Σ': 'E', 'σ': 'o', 'ς': 's', 'Θ': 'O', 'θ': 'o', 'Φ': 'O', 'φ': 'o', 'Ω': 'O',
    'ω': 'w', 'Π': 'N', 'π': 'n', 'Ψ': 'Y', 'ψ': 'y', 'μ': 'u', 'η': 'n', 'ρ': 'p', 'Ρ': 'P', 'τ': 't', 'ν': 'v', 'γ': 'y', 'Γ': 'R', 'Χ': 'X',
    'χ': 'x', 'ε': 'e', 'α': 'a', 'β': 'b', 'κ': 'k', 'ι': 'i', 'υ': 'u', 'ο': 'o', 'δ': 'd', 'ζ': 'z',
    'И': 'N', 'и': 'n', 'Я': 'R', 'я': 'r', 'Д': 'A', 'д': 'a', 'Л': 'A', 'л': 'a', 'П': 'N', 'п': 'n', 'Г': 'R', 'г': 'r', 'Ш': 'W', 'ш': 'w',
    'Щ': 'W', 'щ': 'w', 'Ч': 'Y', 'ч': 'y', 'У': 'Y', 'у': 'y', 'Ф': 'O', 'ф': 'o', 'Э': 'E', 'э': 'e', 'З': 'E', 'з': 'e', 'Ь': 'B', 'ь': 'b',
    'Ъ': 'B', 'ъ': 'b', 'Б': 'B', 'б': 'b', 'Ю': 'IO', 'ю': 'io', 'Ц': 'U', 'ц': 'u', 'Р': 'P', 'р': 'p', 'С': 'C', 'с': 'c', 'Н': 'H', 'н': 'h',
    'В': 'B', 'в': 'b', 'Х': 'X', 'х': 'x',
    '₳': 'A', '₿': 'B', '¢': 'c', '₵': 'C', '€': 'E', '£': 'L', '₦': 'N', '¥': 'Y', '$': 'S', '₮': 'T', '†': 't', '‡': 't', '∑': 'E', '∏': 'N',
    '∀': 'A', '∂': 'd', '√': 'V', '№': 'N', '@': 'a', '卂': 'A', '乃': 'B', '匚': 'C', '刀': 'D', '乇': 'E', '千': 'F', '卄': 'H', '丨': 'I',
    '工': 'I', '长': 'K', '乚': 'L', '爪': 'M', '几': 'N', '口': 'O', '卩': 'P', '尺': 'R', '丂': 'S', '丅': 'T', '凵': 'U', '山': 'W', '乂': 'X',
    '丫': 'Y', '乙': 'Z', 'ム': 'A', 'ㄖ': 'O', 'ㄒ': 'T', 'ㄥ': 'L', 'ㄩ': 'U'}
#: por su SONIDO, cuando la palabra entera es griega o cirílica
SONIDO = {
    'α': 'a', 'β': 'b', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x',
    'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o',
    'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ж': 'zh', 'з': 'z', 'и': 'i', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
    'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'ы': 'y', 'э': 'e', 'ю': 'yu', 'я': 'ya', 'ь': '', 'ъ': ''}
#: latinas que NFKD no separa, y las cirílicas que son iguales a una latina
LATINAS = {'ø': 'o', 'ł': 'l', 'đ': 'd', 'ð': 'd', 'ħ': 'h', 'ŧ': 't', 'ı': 'i', 'ĸ': 'k', 'ŋ': 'n', 'ə': 'e', 'ɛ': 'e', 'ɔ': 'o', 'ʌ': 'a', 'ƶ': 'z',
           'ɨ': 'i', 'ʉ': 'u', 'ɍ': 'r', 'ɏ': 'y', 'ƀ': 'b', 'ȼ': 'c', 'ɇ': 'e', 'ǥ': 'g', 'ɉ': 'j', 'ꝁ': 'k', 'ƚ': 'l', 'ᵽ': 'p', 'þ': 'p', 'ß': 'ss',
           'æ': 'ae', 'œ': 'oe', 'ʀ': 'r', 'ɴ': 'n', 'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h', 'ɪ': 'i', 'ᴊ': 'j',
           'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ᴏ': 'o', 'ᴘ': 'p', 'ǫ': 'q', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y', 'ᴢ': 'z', 'ɐ': 'a',
           'ɑ': 'a', 'ɡ': 'g', 'ʋ': 'v', 'ʂ': 's', 'ʈ': 't', 'ɖ': 'd', 'ɦ': 'h', 'ɱ': 'm', 'ɳ': 'n', 'ɾ': 'r', 'ʐ': 'z', 'ƙ': 'k', 'ɓ': 'b', 'ƈ': 'c', 'ɗ': 'd',
           'ɠ': 'g', 'ʝ': 'j', 'ƥ': 'p', 'ƭ': 't', 'ƴ': 'y', 'ȥ': 'z', 'а': 'a', 'е': 'e', 'о': 'o', 'к': 'k', 'м': 'm', 'т': 't', 'і': 'i', 'ј': 'j', 'ѕ': 's'}
_BANDERA = re.compile('[\U0001F1E6-\U0001F1FF]')


def _letras(palabra):
    """Una palabra con cada letra de adorno en su letra de siempre; lo que no es letra ni número, afuera."""
    s = ''.join(c for c in unicodedata.normalize('NFKD', palabra) if not unicodedata.combining(c))
    es = lambda c, *al: any(unicodedata.name(c, '').startswith(a) for a in al)       # noqa: E731
    ls = [c for c in s if c.isalpha()]
    # ⚠️ ΣΚΙΑ (toda griega) se lee SKIA; «MΛXIΞ», con latinas, por la forma
    sonido = bool(ls) and all(es(c, 'GREEK', 'CYRILLIC') for c in ls)
    out = ''
    for c in s:
        b = c.lower()
        if c.isascii():
            t = c if c.isalnum() else FORMA.get(c, '') if len(ls) > 1 and c in '$@' else ''
        elif sonido and b in SONIDO:
            t = SONIDO[b]
        elif b in LATINAS:
            t = LATINAS[b]
        elif c in FORMA:
            t = FORMA[c]
        else:
            t = c if c.isdigit() and c.isascii() else ''
        out += t.upper() if t and c != b and c.isupper() else t
    return out


def limpio(nombre):
    """El nombre como se escribe en la Lista: sin el «👤 |» ni el «🎤3 ·» del apodo, sin emojis ni adornos, y con las letras de
    siempre. Guarda espacios y mayúsculas. Sin banderas (van aparte)."""
    s = _BANDERA.sub(' ', str(nombre or ''))
    if '|' in s:                                         # «👤 | MΛ𝕏IΞ», «#3 | DSS | Nombre»: el nombre es lo último que dice algo
        ps = [p for p in s.split('|') if any(_letras(x) for x in p.split())]
        s = ps[-1] if ps else s
    return ' '.join(x for x in (_letras(p) for p in re.split(r'[\s_\-.·•,/]+', s)) if x)


def llano(nombre):
    """Con qué se compara: `limpio()` en minúsculas y sin espacios. `''` si no queda nada (un nombre de puros símbolos)."""
    return re.sub(r'[^a-z0-9]', '', _letras(_BANDERA.sub('', str(nombre or ''))).lower())


def pais(nombre):
    """Los países de sus banderas («TOKIO 🇯🇵» → {'jp'}), en minúsculas. Vacío si no lleva."""
    ls = [chr(ord(c) - 0x1F1E6 + 97) for c in _BANDERA.findall(str(nombre or ''))]
    return {a + b for a, b in zip(ls[::2], ls[1::2])}


def unico(nombre, gente):
    """La persona de `gente` (ver `indice()`) que se llama igual en letras de siempre, o None si no hay o si hay más de una: dos que
    se escriben igual en limpio son dos personas hasta que alguien diga lo contrario. Y si el nombre trae una bandera que no es
    la suya, tampoco: la bandera separa a dos que se llaman igual. Con menos de 3 letras, no."""
    k = llano(nombre)
    s = gente.get(k) if len(k) >= 3 else None
    if not s or len({p for p, _ in s}) != 1:
        return None
    suyas = {c for _, c in s if c}
    b = pais(nombre)
    return None if b and suyas and not (b & suyas) else next(iter(s))[0]


def indice(pares):
    """`{llano: {(persona, país), …}}` de [(cómo se escribe, persona[, país])]: el nombre y cada AKA."""
    out = {}
    for x in pares:
        k = llano(x[0])
        if k:
            out.setdefault(k, set()).add((x[1], (x[2] if len(x) > 2 else '') or ''))
    return out


def _self_check():
    mal = []
    casos = {'MΛ𝕏IΞ': 'maxie', 'TøKīØ': 'tokio', 'TOKIO 🇯🇵': 'tokio', 'dulux🖤': 'dulux', 'ItsLuisツ': 'itsluis', '𝖣𝖻𝖾𝗓𝖾 ⋆｡': 'dbeze',
             '🂡 𝖊𝖉𝖉𝖎𝖊 🂡': 'eddie', '99 ΣΚΙΑ': '99skia', '✝𝑻̶𝒉̶𝒆̶_̶𝑹̶𝒂̶𝒏̶𝒅̶𝒐̶': 'therando', 'Łucas': 'lucas', 'Ñoño': 'nono', 'ReyesVz♧Am': 'reyesvzam',
             '𝔥𝔞𝔠': 'hac', 'A$AP': 'asap', 'R3D': 'r3d', '🔥🔥': '', 'MCO': 'mco', 'Игорь': 'igor', 'ꜱᴏᴜʟ ʙ': 'soulb', '𝐑𝐚𝐧𝐠𝐨': 'rango'}
    for a, b in casos.items():
        if llano(a) != b:
            mal.append('%s → %r, no %r' % (a, llano(a), b))
    for a, b in {'👤 | MΛ𝕏IΞ': 'MAXIE', '👤 | dulux🖤': 'dulux', 'TøKīØ': 'ToKiO', '#3 | DSS | Mc Glock 🇲🇽': 'Mc Glock'}.items():
        if limpio(a) != b:
            mal.append('limpio(%s) → %r, no %r' % (a, limpio(a), b))
    g = indice([('TøKīØ', 1), ('Max', 2), ('MAX', 3), ('Delux', 4)])
    b = indice([('TøKīØ', 1, 'us')])
    if unico('TOKIO', b) != 1 or unico('TOKIO 🇺🇸', b) != 1 or unico('TOKIO 🇯🇵', b) is not None or pais('a 🇲🇽🇨🇴') != {'mx', 'co'}:
        mal.append('la bandera de otro país es otra persona')
    if unico('TOKIO', g) != 1 or unico('max', g) is not None or unico('dulux', g) is not None:
        mal.append('unico(): una persona, dos iguales o ninguna')
    print('  🔴 letras: ' + ' · '.join(mal) if mal else '  ✅ letras: %d nombres de adorno, bien leídos' % len(casos))
    return 1 if mal else 0


if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        sys.exit(_self_check())
    for x in sys.argv[1:]:
        print('%s → %s · %s' % (x, limpio(x), llano(x)))
