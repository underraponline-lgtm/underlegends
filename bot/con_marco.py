# -*- coding: utf-8 -*-
"""🖼️ LAS CARTAS CON SU MARCO, EN LA IMAGEN: `<clave>/<carta>-m.webp` en R2, para /card y la descarga.

    python bot/con_marco.py --quienes "DLX"              saca la foto, la sube y le avisa al objeto
    python bot/con_marco.py --quienes "DLX" --simulacro  la saca y la deja en salida_marcos/, sin subir
    python bot/con_marco.py --auto                       self-check

Dlx, 26/10/2026: *«pon la decoración en mi tarjeta»*. El marco del Pase se dibuja en la página (`ConMarco`, en
web/src/marcos.jsx: la corona, el talón, la camiseta o la cadena…), así que en la imagen de la carta no estaba: /card y la
descarga salían sin él. Este script abre la carta sola con su marco (`#/marco/<clave>/<carta>/<servidor>/<país>`,
web/src/marco_solo.jsx) con Chromium, le saca una foto con fondo transparente y la sube al lado de la carta.

⚠️ ES LA MISMA PIEZA QUE SE VE EN EL PERFIL, no un segundo dibujo en Python: si el marco cambia en la página, cambia acá
solo. Dos dibujos del mismo marco serían el bug de «un default que no es la decisión», con la página y Discord mostrando
cosas distintas.

⚠️ LA FOTO MIDE LA UNIÓN de todo lo que se pinta (la corona sobresale por arriba, el talón por el costado), como los
exportadores de las cartas: un recorte a la caja de la carta se comería justo la decoración.

🔑 EL OBJETO ANOTA CON QUÉ MARCO SE SACÓ (`/avisos/redibujo-listo`, `marcos`): /card usa la `-m` sólo mientras ése siga
siendo tu marco. Si cambias de marco, vuelve a la carta sin marco hasta la foto nueva, que pide el mismo cambio.
"""
import contextlib
import io
import json
import os
import sys

SCR = os.path.dirname(os.path.abspath(__file__))
BASE = os.path.dirname(SCR)
for _p in (SCR, BASE, os.path.join(BASE, 'sheet')):
    if _p not in sys.path:
        sys.path.insert(0, _p)

#: la página; `LG_WEB` la cambia para probar contra la copia local
WEB = os.environ.get('LG_WEB') or 'https://underlegends.pages.dev/freestyle-rap'
CARTAS = ('temporada', 'competitivo', 'pais', 'servidor')
SALIDA = os.path.join(BASE, 'salida_marcos')
#: la carta se dibuja a 300 px (la misma que «completa» en `ConMarco`) y se fotografía a 3× → 900 px, como las cartas
ESCALA = 3

# 🎞️ LA FOTO SE MUEVE COMO EN LA PÁGINA (20/11/2026, Dlx: «no podemos ponernos efectos en las tarjetas porque salen en PNG,
# no en GIF donde el efecto se puede poner… asegúrate que cuando mostremos el comando de tarjeta todo se vea y funcione
# correctamente… y que se vea bien en el celular»). Los efectos de carta de la Tienda (C1…C17) y el marco del Pase (su
# brillo que barre y sus destellos) son animaciones de CSS: la foto quieta las congelaba en un cuadro cualquiera. Ahora,
# si algo de la carta se mueve, se FILMA: se congelan todas sus animaciones y se las adelanta cuadro por cuadro con
# `currentTime` (exacto, no depende de lo rápida que sea la máquina) y sale un WebP ANIMADO, con transparencia entera.
#   · WebP y no GIF, MEDIDO EN SU CELULAR: Discord mueve los dos, pero el GIF tiene transparencia de todo o nada y le dejaba
#     un círculo detrás a cada destello (el halo, cortado), y pesaba 9 veces más (C2: 382 KB contra 3,4 MB)
#   · LA VUELTA CIERRA PERFECTA (21/11/2026, Dlx: «que inicien y terminen en un loop perfecto, ya que algunos terminan
#     antes de tiempo y no se sincronizan bien»). Si lo que tarda cada animación (con `alternate`, el doble) cabe entero
#     en `TOPE_LOOP`, es su mínimo común múltiplo y nada cambia. Si no —C7 tiene 42 destellos de 1,2 a 2,6 s; el marco
#     Embajador, 5,5 y 2,4—, se busca la vuelta en la que cada una da un número ENTERO de vueltas con el menor ajuste de
#     velocidad (`bucle()`): el último cuadro empalma con el primero. Antes se tomaba la más larga y se fundía el final,
#     y las demás «terminaban antes»: se cortaban a mitad de su vuelta. En la página no cambia nada
#   · FILMADA A 2× (600 px de carta), en otra página: Discord no la muestra más ancha, a 3× pesaba más del doble, y el
#     filtro SVG del contorno del marco hacía que cada cuadro tardara 4 s (a 2×, 1,8)
# 🎞️ A 20 CUADROS POR SEGUNDO, TAMBIÉN LAS VUELTAS LARGAS (28/11/2026, Drako: «¿soy yo o va un poco lageado el efecto?»).
# Lo que pasa de 3 s se filmaba a 10 (`FPS_LARGO`), por lo que cuesta cada cuadro con el filtro del marco, y casi todo cae
# ahí: el holográfico (C1, el de Drako y Erian) va y vuelve en 3,6 s, o sea 7,2 s de vuelta y 72 cuadros de 100 ms. Un
# brillo que barre la carta a 10 cuadros salta de a tirones; en la página corre a 60. Medido con la carta de Drako (marco
# Plata + C1): 144 cuadros de 50 ms, 1,7 s cada uno (4 min) y 2,2 MB. El tiempo lo cuida `TOPE_FILMAR`, no el ritmo
FPS = 20
FPS_LARGO = 20      # la vuelta pasa de 3 s: igual que las cortas (ver arriba)
FPS_MIN = 12        # lo menos que se baja si filmarla entera a `FPS_LARGO` pasa de `TOPE_FILMAR`
TOPE_FILMAR = 240   # s por carta: más que esto (un marco caro y una vuelta de 8 s), menos cuadros por segundo. Medido el
                    # 28/11 con el Embajador de Dlx + C6: 3,1 s cada cuadro, sale a 12 por segundo; la de Drako, a 20
# ⚡ lo que va A SALTOS (`steps()`: el parpadeo del neón, C10; el glitch, C11) cambia en un instante y dura poco: el neón
# se apaga 50 ms tres veces en 5 s, y a 10 cuadros por segundo se veía una sola (medido el 21/11/2026). A 20, cada salto
# de 50 ms o más cae en un cuadro; los cuadros iguales seguidos el WebP los junta, así que pesa casi lo mismo
FPS_PASOS = 20
TOPE_LOOP = 6000    # ms
TOPE_LARGO = 8000   # ms: si una sola animación ya tarda más que TOPE_LOOP (la nebulosa de C14: 16 s)
ESCALA_ANIM = 2
VISTA = {'width': 900, 'height': 1100}
PESO_MAX = 2500000  # bytes: más que esto, baja la calidad; después, la achica lo justo; recién ahí saltea cuadros
ACHICA_MIN = 0.7    # lo más que se achica el lado antes de saltear cuadros (un cuadro de cada dos: tirones de 10 por segundo)


def _j(*p, defecto=None):
    try:
        with io.open(os.path.join(BASE, *p), encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return defecto


def pases_publicos():
    """Lo público del Pase: `m` (`{clave: [marco, estilo, serie]}`, quienes tienen marco) y `tp` (lo que cada uno se puso
    en la Tienda, `{clave: {ranura: pieza}}`)."""
    import requests
    try:
        r = requests.get('https://underlegends.pages.dev/api/avisos/pases', timeout=30)
        return (r.json() or {}) if r.status_code == 200 else {}
    except (OSError, ValueError):
        return {}


def marcos_publicos():
    """`{clave: [marco, estilo, serie]}` de quienes tienen marco puesto (lo público del Pase)."""
    return pases_publicos().get('m') or {}


def firma_de(m, tc):
    """🖼️🃏 Lo que lleva la foto: el marco (`marco|estilo`) y, desde la tanda 3b de la Tienda, el efecto de carta (`|C1`;
    sin marco, `-|-|C1`). ⚠️ La misma cuenta que `firmaImagen()` en bot/avisos.js: si no coinciden, /card nunca la usa"""
    if not m and not tc:
        return ''
    return ('%s|%s' % (m[0], m[1]) if m else '-|-') + ('|' + tc if tc else '')


#: 🃏 la ranura de cada carta en la Tienda (28/11/2026: cada efecto es de UNA carta). La misma tabla que `RANURA_FX` de
#: bot/tienda.js, en el mismo orden: si no coinciden, la firma no coincide y /card nunca usa la foto
RANURA_FX = (('temporada', 'carta'), ('competitivo', 'carta-comp'), ('servidor', 'carta-sv'), ('pais', 'carta-pais'))


def firma_efectos(t):
    """🃏 Los efectos puestos de alguien (`{ranura: pieza}`, lo de `tp` en /avisos/pases) para la firma: `t:C1,c:C30`, o ''.
    ⚠️ La misma cuenta que `firmaEfectos()` de bot/tienda.js"""
    t = t or {}
    return ','.join('%s:%s' % (c[0], t[r]) for c, r in RANURA_FX if t.get(r))


def efecto_de(t, carta):
    """🃏 El efecto que lleva ESA carta de alguien, o ''"""
    return str((t or {}).get(dict(RANURA_FX).get(carta, ''), '') or '')


def datos_de(raw):
    """`(clave, servidor, país, [cartas])` de alguien, para la ruta de la foto. El servidor y el país, como los dibuja su
    carta: del pool si compite, del padrón si no (el primero de `servidores_de.json`, como `03_Servidor/generar.py`)."""
    from comun.claves import clave
    k = clave(raw)
    pool = {x.get('raw'): x for x in (_j('datos', 'temporada_pool.json', defecto=[]) or [])}
    sv, cc = '', ''
    if raw in pool:
        sv, cc = pool[raw].get('sv') or '', str(pool[raw].get('cc') or '').lower()
    else:
        p = next((x for x in (_j('datos', 'padron.json', defecto=[]) or []) if x.get('raw') == raw), None)
        if p:
            sv = ((_j('datos', 'servidores_de.json', defecto={}) or {}).get(str(p.get('discord_id') or '')) or [''])[0]
            import subir_web as SW
            cc = ((SW._banderas(p.get('full') or '') or [''])[0] or '').lower()
    tiene = (_j('datos', 'cartas_r2.json', defecto={}) or {}).get(k) or {}
    return k, sv, cc, [c for c in CARTAS if c in tiene]


def abrir(pag, k, carta, sv, cc):
    """Abre la carta sola con su marco y deja todo transparente alrededor. Devuelve la caja a fotografiar (con `prop`, el
    alto / ancho de la carta sola), o `None` si no lleva nada puesto."""
    ir(pag, k, carta, sv, cc)
    return encuadrar(pag)


def ir(pag, k, carta, sv, cc):
    """La primera mitad de `abrir()`: sólo pide la página. Así dos se cargan a la vez (`filmar_carta()`)."""
    pag.goto('%s/marco/%s/%s/%s/%s' % (WEB, k, carta, sv or '-', cc or '-'), wait_until='domcontentloaded', timeout=45000)


def encuadrar(pag):
    """La otra mitad de `abrir()`: espera a que la carta esté lista y devuelve la caja."""
    # listo: la carta cargó y el marco ya se sabe (ver marco_solo.jsx)
    pag.wait_for_function("""() => { const h = document.querySelector('#inicio-nuevo');
        const m = h && h.shadowRoot && h.shadowRoot.querySelector('.ms');
        return m && m.dataset.listo === '1'; }""", timeout=45000)
    # 🎞️ y que la pantalla de carga ya se haya ido: mientras tapa, la página tiene sus animaciones apagadas
    # (`.app.tapado`) y la foto saldría quieta aunque la carta se mueva
    try:
        pag.wait_for_function("() => document.documentElement.classList.contains('lg-fuera') || "
                              "!document.getElementById('lg-carga')", timeout=15000)
    except Exception:                                    # noqa: BLE001
        pass
    pag.wait_for_timeout(600)
    # 📐 la carta entera adentro de la caja, o se vuelve a medir: una vez (20/11/2026, el dragón C15) se midió antes de que
    # la carta terminara de acomodarse y la foto salió cortada a la altura del número. Tres intentos; si no, no va
    for _ in range(3):
        c = pag.evaluate(JS_CAJA)
        if not c or (c['carta'][3] > 50 and c['carta'][1] + c['carta'][3] <= c['height'] + 1):
            return c
        pag.wait_for_timeout(800)
    raise ValueError('la carta no entra entera en la foto')


#: la caja a fotografiar, con todo transparente alrededor (ver `abrir()`)
JS_CAJA = """() => {
        // todo transparente alrededor, y nada de la página vieja encima
        const st = document.createElement('style');
        st.textContent = 'html,body{background:transparent!important} body *{visibility:hidden!important} #inicio-nuevo{visibility:visible!important}';
        document.head.appendChild(st);
        const raiz = document.querySelector('#inicio-nuevo').shadowRoot;
        const ms = raiz.querySelector('.ms');
        if (ms.dataset.marco !== '1') return null;
        // la unión de todo lo que se pinta (la corona y las alas salen de la caja de la carta), CON MARGEN: el
        // contorno del marco es un filtro SVG que pinta por fuera de las cajas, y medir sólo las cajas cortaba
        // el pie (Dlx, 26/10/2026: «se sigue cortando un poquito el espacio de abajo»). El recorte justo lo
        // hace Python después, por el alfa de lo que de verdad se pintó
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const e of ms.querySelectorAll('*')) {
          if (e.closest('.mk-defs')) continue;
          const r = e.getBoundingClientRect();
          if (r.width < 1 || r.height < 1) continue;
          x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom);
        }
        const im = ms.querySelector('.ms-img');
        let img = im.getBoundingClientRect();
        // con insignias, la caja de la imagen es la de una carta sin ellas y la pinta agrandada (web/src/ancha.js): lo que se
        // pintó mide su ancho, y el alto que le toca a esa imagen
        if (im.dataset.ancha) {
          const al = img.width * im.naturalHeight / im.naturalWidth;
          img = { left: img.left, top: img.top + (img.height - al) / 2, width: img.width, height: al };
        }
        const M = 60;
        // 🃏 la tarjeta de crew (`data-justo="izquierda,derecha"`): el cuerpo exacto y lo que asoman sus estilos, nada de aire.
        // Así su imagen mide lo mismo que una Temporada con estilos (web/src/ancha.js)
        if (ms.dataset.justo) {
          const [iz, de] = ms.dataset.justo.split(',').map(Number);
          return { x: img.left - iz, y: img.top, width: img.width + iz + de, height: img.height, prop: img.height / img.width,
                   carta: [iz, 0, img.width, img.height], justo: 1 };
        }
        const x = Math.max(0, x0 - M), y = Math.max(0, y0 - M);
        // y dónde está la carta sola dentro de la foto (para `limitar()`)
        return { x, y, width: x1 - x0 + 2 * M, height: y1 - y0 + 2 * M, prop: img.height / img.width,
                 carta: [img.left - x, img.top - y, img.width, img.height] };
    }"""


#: 🏎️ cuántas se filman a la vez (19/12/2026). Una animada son de 1 a 3 minutos y se hacían de a una, en el medio de cada tanda:
#: ese día una tanda de 40 personas tardó 54 min, otra igual 7, y tres corridas seguidas murieron en el tope de 120. El runner
#: de GitHub tiene 4 núcleos; en una PC, como mucho la mitad de los suyos. Con 4 no gana nada (24/12/2026, las mismas 8 cartas:
#: 120 s con 3, 127 con 4)
A_LA_VEZ = 3


#: cuánto cuesta una animada contra una quieta (24/12/2026: ~50 s contra ~9)
PESA_ANIMADA = 5


def repartir(trabajos, n, mueven=()):
    """`trabajos` en hasta `n` partes parejas, sin vacías. Parejas en TIEMPO: primero las animadas (`mueven`), cada una a la
    parte que menos lleva. Repartidas por cantidad, una parte terminaba con las animadas y las otras la esperaban."""
    n = max(1, min(n, len(trabajos)))
    partes, lleva = [[] for _ in range(n)], [0] * n
    for t in sorted(trabajos, key=lambda t: (t[0], t[1]) not in mueven if mueven else 0):
        i = lleva.index(min(lleva))
        partes[i].append(t)
        lleva[i] += PESA_ANIMADA if mueven and (t[0], t[1]) in mueven else 1
    return partes


def fotos(trabajos, mueven=()):
    """`trabajos`: `[(clave, carta, servidor, país)]`. Devuelve `{(clave, carta): ruta}` de las que salieron, filmando varias a
    la vez, cada proceso con su navegador. Si un proceso se cae, se pierden sólo las suyas: la vuelta que viene las pide.
    `mueven`: las `(clave, carta)` que seguro se mueven (`se_mueve()`), para repartirlas y abrirlas derecho a filmar."""
    cpu = os.cpu_count() or 2
    n = min(A_LA_VEZ, cpu if os.environ.get('GITHUB_ACTIONS') else max(1, cpu // 2))
    partes = repartir(list(trabajos), n, mueven)
    if len(partes) < 2:
        return _fotos(trabajos, mueven)
    import concurrent.futures as futuros
    out = {}
    with futuros.ProcessPoolExecutor(len(partes)) as ex:
        for f in futuros.as_completed([ex.submit(_fotos, p, mueven) for p in partes]):
            try:
                out.update(f.result())
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ una parte de las cartas con marco no salió: %s' % str(e)[:90])
    return out


def _fotos(trabajos, mueven=()):
    """Una parte de `fotos()`, en su proceso: un PNG (quieta) o un WebP animado por carta."""
    from playwright.sync_api import sync_playwright
    os.makedirs(SALIDA, exist_ok=True)
    out = {}
    with sync_playwright() as pw:
        nav = pw.chromium.launch()
        pag = nav.new_page(viewport=VISTA, device_scale_factor=ESCALA)
        # 🎞️ la que filma, a `ESCALA_ANIM`: el contorno del marco es un filtro SVG que se vuelve a dibujar en cada cuadro,
        # y a 3× cada uno tardaba 4 s (medido con el de Embajador: 375 s una carta); a 2×, 1,8 s
        # 🔥 y el horno, su gemela: ahí se dibuja una sola vez lo que no cambia (ver `hornear()`)
        cine = horno = None
        for k, carta, sv, cc in trabajos:
            try:
                anim = os.path.join(SALIDA, '%s_%s.webp' % (k, carta))

                def filma(prop=None):
                    nonlocal cine, horno
                    cine = cine or nav.new_page(viewport=VISTA, device_scale_factor=ESCALA_ANIM)
                    horno = horno or nav.new_page(viewport=VISTA, device_scale_factor=ESCALA_ANIM)
                    return filmar_carta(cine, k, carta, sv, cc, prop, anim, horno)

                # ⚡ la que ya se sabe que se mueve va derecho a filmarse, sin abrirla antes a 3×
                n = filma() if (k, carta) in mueven else 0
                if not n:
                    caja = abrir(pag, k, carta, sv, cc)
                    if not caja:
                        print('   · %s/%s: sin marco puesto' % (k, carta))
                        continue
                    prop, cj = caja.pop('prop'), caja.pop('carta')
                    # 🎞️ si algo se mueve (el efecto de la Tienda, el marco), se filma; si no, la foto de siempre
                    n = filma(prop) if pag.evaluate(JS_QUIETAS) else 0
                if n:
                    ruta = anim
                    print('   ✅ %s/%s · animada, %d cuadros, %d KB' % (k, carta, n, os.path.getsize(ruta) // 1024))
                else:
                    ruta = os.path.join(SALIDA, '%s_%s.png' % (k, carta))
                    pag.screenshot(path=ruta, clip=caja, omit_background=True)
                    recortar(ruta, prop, carta=[v * ESCALA for v in cj])
                    print('   ✅ %s/%s' % (k, carta))
                out[(k, carta)] = ruta
            except Exception as e:                       # noqa: BLE001
                print('   ⚠️ %s/%s: %s' % (k, carta, str(e)[:90]))
        nav.close()
    return out


#: 🎞️ en la página: termina lo que se está moviendo una sola vez (una entrada, una transición: si no, los primeros cuadros
#: salen con un velo), congela todo lo que se repite DENTRO DE LA CARTA (`.ms`) y devuelve lo que tarda en volver al
#: principio cada una (con `alternate`, el doble). `[]` si nada se mueve: va la foto de siempre
JS_QUIETAS = """() => {
    const raiz = document.querySelector('#inicio-nuevo').shadowRoot, ms = raiz.querySelector('.ms');
    const todas = [...document.getAnimations(), ...raiz.getAnimations()];
    for (const a of todas) {
      const t = a.effect && a.effect.getTiming();
      if (t && t.iterations !== Infinity) { try { a.finish(); } catch (e) {} }
    }
    const dentro = (a) => { const e = a.effect && a.effect.target; return !!(e && ms.contains(e)); };
    const rep = raiz.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations === Infinity && dentro(a));
    window.__lgFilmar = rep.map((a) => { a.pause(); return [a, Number(a.currentTime) || 0]; });
    // uno por animación, en el mismo orden que `__lgFilmar` (el ajuste de velocidad de cada una va por su lugar)
    return rep.map((a) => { const t = a.effect.getTiming();
      return Math.round((Number(t.duration) || 0) * (/alternate/.test(t.direction) ? 2 : 1)); });
}"""


def bucle(periodos):
    """La vuelta de la foto animada (ms) y cuánto avanza cada animación por cada ms de la vuelta (`ks`, en el orden de
    `periodos`): con ese avance, cada una da un número entero de vueltas y el último cuadro empalma con el primero.
    Devuelve `(L, ks, ajuste)`, con `ajuste` el mayor cambio de velocidad (0.08 = 8 %).
    · si todas caben enteras en `TOPE_LOOP` (su mínimo común múltiplo, en centésimas), `ks` son todos 1: nada cambia
    · si no, se prueba cada vuelta de 1 s al tope, de a 50 ms, y gana la de menor ajuste (y, empatadas, la más corta)"""
    import math
    ps = [float(p) if p and p > 0 else 0.0 for p in periodos]
    validos = sorted(set(int(round(p)) for p in ps if p >= 50))
    if not validos:
        return 0, [1.0] * len(ps), 0.0
    m = 1
    for d in set(max(1, int(round(p / 10.0))) for p in validos):
        m = m * d // math.gcd(m, d)
    if m * 10 <= TOPE_LOOP:
        return m * 10, [1.0] * len(ps), 0.0
    tope = TOPE_LOOP if validos[-1] <= TOPE_LOOP else TOPE_LARGO
    mejor = None
    for L in range(1000, tope + 1, 50):
        aj = max(abs(max(1, round(L / p)) * p / L - 1.0) for p in validos)
        if mejor is None or aj < mejor[1] - 1e-9:
            mejor = (L, aj)
    L = mejor[0]
    ks = [(max(1, round(L / p)) * p / L) if p >= 50 else 1.0 for p in ps]
    return L, ks, round(mejor[1], 4)


# 🔥 EL HORNO (24/12/2026): LO QUE NO CAMBIA SE DIBUJA UNA VEZ. Filmar se llevaba tres cuartos de cada corrida de dibujo (86 de
# los 120 minutos el 22/12, y 14 de las últimas 200 corridas murieron en ese tope). Medido: cada cuadro costaba de 0,35 a 1,4 s, y
# casi todo era el filtro SVG del contorno (`feMorphology`) rehecho entero, cuando lo único que se mueve en un marco Oro es la
# franja de brillo (una MÁSCARA que barre) y tres destellos. El contorno de la carta y el anillo que la franja descubre son
# siempre iguales: se les saca una foto y esa foto toma el lugar del filtro, con la misma máscara y los mismos destellos
# encima. Queda en unos 100 ms por cuadro. Con eso y con no comprimir de más (`animada()`), las mismas 8 cartas, en GitHub:
# de 498 y 696 s (dos corridas) a 158.
#   · ES EL MISMO DIBUJO, y no se da por hecho: antes de poner lo horneado se sacan dos cuadros como siempre y después se
#     comparan con los mismos dos ya horneados (`iguales()`). Si no son iguales, se filma como antes (`filmar_carta()`)
#   · SE HORNEA EN OTRA PÁGINA, nunca en la que filma: para sacar la foto hay que esconder los destellos, y Chromium les
#     rehace la capa al volver: el borde de la estrella salía distinto en ~20 píxeles
#   · la carta con un efecto ADENTRO (C1, C7…) no se hornea: su contorno sigue a lo que se mueve. Sólo su franja
#   · y con insignias, al revés: sólo la carta. La página le agranda la imagen del brillo (web/src/ancha.js) y ahí Chromium
#     calcula el borde del anillo un píxel distinto según cuánto se vea: horneada, a la franja le cambiaban hasta 1.174
#     píxeles. Se la deja viva: 430 ms por cuadro en vez de 100, y sale idéntica
JS_MK = "const raiz = document.querySelector('#inicio-nuevo').shadowRoot, mk = raiz.querySelector('.ms .mk');"

#: qué se puede hornear (`img`: la carta con su contorno; `bri`: el anillo del brillo) y dónde está cada cosa: las dos
#: páginas tienen que decir lo mismo
JS_HORNO_QUE = """() => {
    %s
    if (!mk) return null;
    const img = mk.querySelector('.mk-img'), bri = mk.querySelector('.mk-bri');
    const mueve = (e) => window.__lgFilmar.map(([a]) => a).filter((a) => e.contains(a.effect.target));
    const c = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
    return { img: !!(img && img.style.filter && !mueve(img).length), bri: !!(bri && bri.style.filter && !bri.dataset.ancha &&
        mueve(bri).every((a) => a.animationName === 'mk-barre')), cajas: [mk, img, bri].map((e) => (e ? c(e) : 0)) };
}""" % JS_MK

#: deja a la vista sólo esa pieza (`sel`), con ese estilo de más (`mas`)
JS_HORNO_SOLO = """([sel, mas]) => {
    %s
    let st = raiz.querySelector('#horno');
    if (!st) { st = document.createElement('style'); st.id = 'horno'; raiz.appendChild(st); }
    st.textContent = '.ms *{visibility:hidden!important} .ms ' + sel + ',.ms ' + sel + ' *{visibility:visible!important;' + mas + '}';
}""" % JS_MK

#: pone lo horneado en la página que filma: la foto en el lugar exacto de donde salió, y el filtro, apagado. La máscara del
#: brillo sigue siendo la de la página: una caja igual, con la misma animación
JS_HORNO_PONER = """async ([img, bri, x, y, w, h]) => {
    %s
    const r = mk.getBoundingClientRect();
    const foto = async (u) => {
      const i = new Image();
      i.src = 'data:image/png;base64,' + u;
      await i.decode();
      i.style.cssText = 'position:absolute;max-width:none;pointer-events:none;image-rendering:pixelated;left:' + (x - r.left)
        + 'px;top:' + (y - r.top) + 'px;width:' + w + 'px;height:' + h + 'px';
      return i;
    };
    const e = mk.querySelector('.mk-img'), b = mk.querySelector('.mk-bri');
    const ib = bri && await foto(bri), ie = img && await foto(img);
    if (ib) {
      const s = document.createElement('span');
      s.className = 'mk-bri'; s.style.animation = 'none'; s.appendChild(ib);
      b.after(s);
      for (const [a] of window.__lgFilmar) if (a.effect.target === b) a.effect.target = s;
      b.style.visibility = 'hidden'; b.style.filter = 'none';
    }
    if (ie) {
      e.style.filter = 'none';
      for (const c of e.children) c.style.visibility = 'hidden';
      e.appendChild(ie);
    }
}""" % JS_MK

#: qué animación es la franja y por dónde va (ver `momentos()`)
JS_FRANJA = "() => { const i = window.__lgFilmar.findIndex(([a]) => a.animationName === 'mk-barre'); return i < 0 ? 0 : [i, window.__lgFilmar[i][1]]; }"


def momentos(pag, L, ks):
    """⚖️ Los dos momentos de la vuelta en que se comprueba lo horneado: con la franja de brillo cruzando el borde de la carta
    (a los 1.190 y 1.375 ms de los 5.500 de `mk-barre`), que es donde se nota si algo cambió. El resto del tiempo ni se ve."""
    f = pag.evaluate(JS_FRANJA)
    if not isinstance(f, list):
        return [0.0, L * 0.3]
    return [((x - f[1]) % 5500) / ks[f[0]] for x in (1190, 1375)]


def hornear(horno, pag, caja, que):
    """Lo que no cambia (`que`) de la carta abierta en `horno`, en fotos, puesto en `pag` (la misma carta, la que filma)."""
    import base64
    import math
    # a píxeles enteros, así cada píxel de la foto cae justo sobre el suyo
    x, y = math.floor(caja['x']), math.floor(caja['y'])
    w = min(VISTA['width'], math.ceil(caja['x'] + caja['width'])) - x
    h = min(VISTA['height'], math.ceil(caja['y'] + caja['height'])) - y

    def foto(sel, mas=''):
        horno.evaluate(JS_HORNO_SOLO, [sel, mas])
        b = horno.screenshot(clip={'x': x, 'y': y, 'width': w, 'height': h}, omit_background=True, type='png')
        return base64.b64encode(b).decode('ascii')

    # ⚠️ el anillo entero va con una máscara LLENA, no sin máscara: sin ella Chromium puede calcular el borde un píxel distinto
    llena = ''.join('%smask-%s:%s!important;' % (p, a, v) for p in ('-webkit-', '') for a, v in (
        ('image', 'linear-gradient(#000,#000)'), ('size', '100% 100%'), ('position', '0 0')))
    bri = foto('.mk-bri', llena) if que['bri'] else ''
    img = foto('.mk-img') if que['img'] else ''
    pag.evaluate(JS_HORNO_PONER, [img, bri, x, y, w, h])


#: segundos que se espera cada foto. `pag.screenshot()` trae este tope de fábrica; pedida derecho a Chromium no hay ninguno, y una
#: que no llega dejaría colgado el proceso hasta las 2 horas del trabajo
TOPE_FOTO = 30


def pedir(cdp, que, params):
    """`cdp.send()` con tope de espera (`TOPE_FOTO`). Si no contesta, `NoEsIgual`: esa carta se filma como siempre. El tope lo
    pone Playwright en sus versiones nuevas (la de GitHub: 1.66); una vieja no lo tiene, y ahí se espera sin tope."""
    import inspect
    from playwright.sync_api import TimeoutError as Tarde
    tope = {'timeout': TOPE_FOTO * 1000} if 'timeout' in inspect.signature(cdp.send).parameters else {}
    try:
        return cdp.send(que, params, **tope)
    except Tarde:
        raise NoEsIgual('Chromium no contestó en %s s' % TOPE_FOTO)


@contextlib.contextmanager
def camara(pag, caja):
    """Lo que saca la foto de `caja` en PNG. Lo mismo que `pag.screenshot()`, pidiéndosela derecho a Chromium con el PNG rápido
    (`optimizeForSpeed`: comprime menos, los píxeles son los mismos): la mitad de tiempo por cuadro."""
    import base64
    try:
        cdp = pag.context.new_cdp_session(pag)
    except AttributeError:                               # la página de mentira del self-check
        yield lambda: pag.screenshot(clip=caja, omit_background=True, type='png')
        return
    # otra sesión no hereda lo que Playwright le puso a la suya: sin esto la foto sale a 1×
    cdp.send('Emulation.setDeviceMetricsOverride', dict(VISTA, deviceScaleFactor=ESCALA_ANIM, mobile=False))
    cdp.send('Emulation.setDefaultBackgroundColorOverride', {'color': {'r': 0, 'g': 0, 'b': 0, 'a': 0}})
    # el mismo recorte que hace `pag.screenshot()`: a la pantalla, y el tamaño para abajo a un entero (sin eso, un píxel más)
    x, y = max(0, caja['x']), max(0, caja['y'])
    clip = {'x': x, 'y': y, 'width': int(min(caja['x'] + caja['width'], VISTA['width']) - x + 1e-3),
            'height': int(min(caja['y'] + caja['height'], VISTA['height']) - y + 1e-3), 'scale': 1}
    try:
        yield lambda: base64.b64decode(pedir(cdp, 'Page.captureScreenshot', {
            'format': 'png', 'optimizeForSpeed': True, 'clip': clip})['data'])
    finally:
        cdp.detach()


class NoEsIgual(Exception):
    """Lo horneado no salió idéntico a la carta de siempre."""


#: ⚖️ lo que cambia un cuadro contra SÍ MISMO sacado dos veces como siempre (medido en GitHub, 24/12/2026: hasta 89 píxeles
#: de un millón, en 8 niveles de 255: el borde de un pedazo de pantalla). Más que esto ya no es el mismo dibujo
RUIDO_PX, RUIDO_NIVEL = 200, 16


def iguales(a, b):
    """¿Dos PNG se ven igual? El mismo dibujo, salvo el ruido de Chromium (`RUIDO_PX`, `RUIDO_NIVEL`)."""
    if a == b:
        return True
    from PIL import Image, ImageChops
    # con el color multiplicado por su transparencia: lo que de verdad se ve
    x, y = (Image.open(io.BytesIO(i)).convert('RGBA').convert('RGBa') for i in (a, b))
    if x.size != y.size:
        return False
    m = None
    for p, q in zip(x.split(), y.split()):
        d = ImageChops.difference(p, q)
        m = ImageChops.lighter(m, d) if m else d
    return m.getextrema()[1] <= RUIDO_NIVEL and x.width * x.height - m.histogram()[0] <= RUIDO_PX


def filmar(pag, caja, periodos, poner=None, lenta=False):
    """Los cuadros de una vuelta, en PNG (bytes), con la página congelada (`JS_QUIETAS`): cada animación avanza a su
    ritmo de `bucle()`, así la vuelta cierra perfecta. Devuelve (cuadros, ms por cuadro). `poner`: lo que pone lo horneado
    (`hornear()`). Con eso y la cámara rápida tiene que verse igual que siempre, o `NoEsIgual`; `lenta`: como siempre."""
    import time
    L, ks, _ = bucle(periodos)
    fps = FPS if L <= 3000 else FPS_LARGO
    # ⚡ el `steps()` de una animación de CSS vive en sus cuadros clave, no en `getTiming()` (que dice `linear`)
    pasos = pag.evaluate("""() => window.__lgFilmar.some(([a]) => /steps/.test(a.effect.getTiming().easing)
                        || a.effect.getKeyframes().some((k) => /steps/.test(k.easing || '')))""")
    if pasos:
        fps = max(fps, FPS_PASOS)

    # la foto se saca con ESE cuadro ya pintado: dos vueltas de la pantalla después (sin eso, la cámara rápida a veces se
    # llevaba el cuadro de antes: medido, hasta 9 de 24 en las cartas con efecto). Con tope: si la pantalla no se mueve, falla
    def poner_en(t):
        pag.evaluate("""([t, ks]) => { window.__lgFilmar.forEach(([a, c], j) => { a.currentTime = c + t * (ks[j] || 1); });
                     return Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
                       new Promise((_, no) => setTimeout(() => no(new Error('la pantalla no se mueve')), 30000))]); }""", [t, ks])

    def de_siempre():
        return pag.screenshot(clip=caja, omit_background=True, type='png')

    prueba, antes = [], []
    if not lenta:
        prueba = momentos(pag, L, ks)
        # ⚖️ dos cuadros como se sacaron siempre, y abajo los mismos dos ya horneados y con la cámara rápida
        for t in prueba:
            poner_en(t)
            antes.append(de_siempre())
        try:
            if poner:
                poner()
        except Exception as e:                           # noqa: BLE001
            raise NoEsIgual(str(e)[:60])

    with contextlib.nullcontext(de_siempre) if lenta else camara(pag, caja) as foto:
        def cuadro(t):
            poner_en(t)
            return foto()

        if not all(iguales(a, cuadro(t)) for a, t in zip(antes, prueba)):
            raise NoEsIgual()

        # ⏱️ lo que cuesta un cuadro manda sólo si filmarla entera pasa de `TOPE_FILMAR` (un marco caro con una vuelta larga):
        # se mide con el primero y se bajan los cuadros por segundo hasta `FPS_MIN`, nunca en lo que va a saltos
        t0 = time.time()
        primero = cuadro(0.0)
        costo = time.time() - t0
        if not pasos and costo * L / 1000.0 * fps > TOPE_FILMAR:
            fps = max(FPS_MIN, int(TOPE_FILMAR / (costo * L / 1000.0)))
        n = max(2, int(round(L / 1000.0 * fps)))
        cuadros = [primero] + [cuadro(i * float(L) / n) for i in range(1, n)]
    return cuadros, int(round(float(L) / n))


#: 📐 CUÁNTO PUEDE SALIRSE UN EFECTO POR CADA COSTADO DE LA CARTA, en la foto de /card (en anchos de carta), y en cuánto se
#: desvanece donde se corta. Dlx, 20/11/2026, mirando en su celular la niebla (C3): *«este último es pequeñísimo»*. Se salía
#: un 35 % por lado, la foto quedaba más ancha que alta (1035 × 888) y Discord achicaba todo para que entrara: la carta
#: salía chiquita. El dragón (C15, 25 % por lado) se veía bien: ése es el tope. En la página el efecto no cambia
SALE_MAX = 0.25
DESVANECE = 0.07


def limitar(x0, x1, carta):
    """El recorte de costado a costado (`x0`, `x1`, en píxeles de la foto) sin pasar de `SALE_MAX` anchos de carta por
    cada lado de la carta (`[x, y, ancho, alto]`). Devuelve `(x0, x1, corta_izq, corta_der)`."""
    if not carta or carta[2] <= 0:
        return x0, x1, False, False
    cx, cw = carta[0], carta[2]
    izq, der = int(round(cx - SALE_MAX * cw)), int(round(cx + cw + SALE_MAX * cw))
    return max(x0, izq), min(x1, der), x0 < izq, x1 > der


def desvanecer(im, izq, der, ancho):
    """El alfa de `im` se apaga en `ancho` píxeles en cada costado que se cortó: la niebla no termina en una línea recta."""
    from PIL import Image, ImageChops
    ancho = max(1, min(int(ancho), im.width // 2))
    if not (izq or der):
        return im
    fila = [255] * im.width
    for i in range(ancho):
        v = int(round(255.0 * (i + 1) / (ancho + 1)))
        if izq:
            fila[i] = min(fila[i], v)
        if der:
            fila[im.width - 1 - i] = min(fila[im.width - 1 - i], v)
    m = Image.new('L', (im.width, 1))
    m.putdata(fila)
    m = m.resize((im.width, im.height))
    r, g, b, a = im.split()
    return Image.merge('RGBA', (r, g, b, ImageChops.multiply(a, m)))


def filmar_carta(cine, k, carta, sv, cc, prop, ruta, horno=None):
    """La carta animada de `k` en `ruta`, filmada en la página `cine` (a `ESCALA_ANIM`), con lo que no cambia dibujado una
    vez en `horno` (`hornear()`); sin `horno`, como siempre. `prop`: el alto / ancho de la carta sola, o `None` para tomarlo
    de `cine`. Devuelve cuántos cuadros quedaron, o 0 si nada se mueve."""
    if horno:
        ir(horno, k, carta, sv, cc)                      # las dos se cargan a la vez
    c2 = abrir(cine, k, carta, sv, cc)
    quietas = cine.evaluate(JS_QUIETAS) if c2 else []
    if not quietas:
        return 0
    p2, cj, justo = c2.pop('prop'), c2.pop('carta'), c2.pop('justo', 0)
    que = cine.evaluate(JS_HORNO_QUE) if horno else None
    if que and (que['img'] or que['bri']):
        try:
            # las dos páginas tienen que decir lo mismo, y cada cosa en el mismo lugar
            encuadrar(horno)
            horno.evaluate(JS_QUIETAS)
            que = que if horno.evaluate(JS_HORNO_QUE) == que else None
        except Exception:                                # noqa: BLE001 — sin horno se filma igual, sólo más lento
            que = None
    else:
        que = None
    try:
        filmado = filmar(cine, c2, quietas, (lambda: hornear(horno, cine, c2, que)) if que else None, lenta=not horno)
    except NoEsIgual as e:
        print('   · %s/%s: no salió idéntica (%s), se filma como antes' % (k, carta, str(e) or 'los píxeles'))
        return filmar_carta(cine, k, carta, sv, cc, prop, ruta)
    return animada(filmado, prop or p2, ruta, [v * ESCALA_ANIM for v in cj], justo=justo)


#: de cada cuántos cuadros va uno a la muestra, y cuánto más que `PESO_MAX` tiene que dar (salteados pesan más que seguidos,
#: porque se parecen menos: medido, un 25 a 33 % más)
MUESTRA, MUESTRA_PESA = 9, 1.3


def parece_pesada(cuadros, ms, comprimir):
    """¿La vuelta entera va a pasar de `PESO_MAX`? Por una muestra. Sólo decide por qué calidad empezar en `animada()`."""
    m = cuadros[::MUESTRA]
    if len(m) < 3:
        return False
    return len(comprimir(m, ms, 75)) / float(len(m)) * len(cuadros) > PESO_MAX * MUESTRA_PESA


def tampoco_entra(antes, chica, pesa, ms, comprimir):
    """¿Achicada también va a pasar de `PESO_MAX`? Lo que pesó entera antes de achicar (`pesa`), por lo que cambia una muestra:
    medido, acierta con menos de 1 % de error. En la duda, que no, y se arma entera."""
    a, b = antes[::MUESTRA], chica[::MUESTRA]
    if len(a) < 3:
        return False
    return pesa * len(comprimir(b, ms, 60)) / float(len(comprimir(a, ms, 60))) > PESO_MAX * 1.03


def animada(filmado, prop, ruta, carta=None, aire=6, justo=0):
    """Arma el WebP animado: el mismo recorte para todos los cuadros (lo que se pintó en CUALQUIERA, con `aire`), el aire a
    los costados si queda más alta que la carta (como `recortar()`; los cuadros ya vienen a `ESCALA_ANIM`), y más
    liviana si pasa de `PESO_MAX`. `justo`: los cuadros ya vienen recortados y no se les toca el borde. Devuelve cuántos cuadros
    quedaron."""
    from PIL import Image
    cuadros, ms = filmado
    ims = [Image.open(io.BytesIO(b)).convert('RGBA') for b in cuadros]
    caja = None
    for im in ims:
        bb = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
        if bb:
            caja = bb if not caja else (min(caja[0], bb[0]), min(caja[1], bb[1]), max(caja[2], bb[2]), max(caja[3], bb[3]))
    if not caja:
        raise ValueError('la carta no se pintó en ningún cuadro')
    W, H = ims[0].size
    if justo:
        caja, prop = (0, 0, W, H), 0
    x0, y0, x1, y1 = max(0, caja[0] - aire), max(0, caja[1] - aire), min(W, caja[2] + aire), min(H, caja[3] + aire)
    x0, x1, ci, cd = limitar(x0, x1, carta)
    w, h = x1 - x0, y1 - y0
    # y la carta entera en los cuadros: si se pintó menos de lo que mide, algo se midió antes de tiempo y no va
    if carta and h < carta[3] * 0.95:
        raise ValueError('la carta salió cortada (%d de %d px de alto)' % (h, carta[3]))
    ancho = int(round(h / prop)) if prop and h / float(w) > prop else w
    out = []
    for im in ims:
        im = desvanecer(im.crop((x0, y0, x1, y1)), ci, cd, DESVANECE * carta[2] if carta else 0)
        if ancho != w:
            lienzo = Image.new('RGBA', (ancho, h), (0, 0, 0, 0))
            lienzo.alpha_composite(im, ((ancho - w) // 2, 0))
            im = lienzo
        out.append(im)

    def comprimir(cs, dur, q):
        b = io.BytesIO()
        cs[0].save(b, 'WEBP', save_all=True, append_images=cs[1:], duration=dur, loop=0, quality=q, method=4, lossless=False)
        return b.getvalue()

    # 🪶 pesada: primero menos calidad; después, más chica, lo justo para entrar (el peso va con el área; Discord no la
    # muestra a 600 px de ancho en el chat); si igual pasa, un cuadro de cada dos (el ritmo se mantiene: cada uno dura el
    # doble, pero vuelven los tirones). Cada vuelta es volver a comprimir todos los cuadros: no se prueba de a poco
    # ⚡ Y SIN COMPRIMIR DE MÁS (24/12/2026): comprimir es lo que más tarda ahora (~30 s la primera vuelta), y las pesadas
    # —casi la mitad— pagaban la de calidad 75 sólo para tirarla. Una muestra dice por cuál empezar: si parece pesada, va
    # primero la de 60, y si ésa ya se pasa, la de 75 también. Elige el ORDEN, nunca el resultado: el que queda es el mismo
    datos = None if parece_pesada(out, ms, comprimir) else comprimir(out, ms, 75)
    if datos is None or len(datos) > PESO_MAX:
        de75, datos = datos, comprimir(out, ms, 60)
        if len(datos) <= PESO_MAX and de75 is None:      # la muestra se equivocó: quizás entraba con más calidad
            de75 = comprimir(out, ms, 75)
            datos = de75 if len(de75) <= PESO_MAX else datos
        if len(datos) > PESO_MAX:
            f = max(ACHICA_MIN, min(0.95, (PESO_MAX / float(len(datos))) ** 0.5 * 0.96))
            lado = (max(1, int(round(out[0].width * f))), max(1, int(round(out[0].height * f))))
            chica = [im.resize(lado, Image.LANCZOS) for im in out]
            # y si achicada tampoco va a entrar, ni se arma entera: derecho a un cuadro de cada dos
            datos = None if tampoco_entra(out, chica, len(datos), ms, comprimir) else comprimir(chica, ms, 60)
            out = chica
            if datos is None or len(datos) > PESO_MAX:
                out, ms = out[::2], ms * 2
                datos = comprimir(out, ms, 60)
    with open(ruta, 'wb') as f:
        f.write(datos)
    chk = Image.open(ruta)
    if not getattr(chk, 'is_animated', False) or chk.mode != 'RGBA':
        raise ValueError('el WebP no quedó animado con transparencia')
    return len(out)


def subir_animada(s, ruta, clave, intentos=3):
    """Sube el WebP animado TAL CUAL: `subir_cartas.subir()` lo volvería a comprimir desde una imagen quieta y quedaría sólo
    el primer cuadro. Devuelve (bytes, md5) o (None, por qué), como aquél."""
    import hashlib
    import subir_cartas as SC
    with open(ruta, 'rb') as f:
        datos = f.read()
    if len(datos) < 1024:
        return None, 'pesa %d bytes' % len(datos)
    for _ in range(intentos):
        try:
            r = s.put('%s/objects/%s' % (SC.API, clave), data=datos, headers={'Content-Type': 'image/webp'}, timeout=120)
            if SC._ok(r, clave) is not None:
                return len(datos), hashlib.md5(datos).hexdigest()[:8]
        except Exception as e:                           # noqa: BLE001
            print('   ⚠️ %s: %s' % (clave, str(e)[:80]))
    return None, 'no subió'


def recortar(ruta, prop, aire=6, carta=None):
    """Recorta la foto a lo que de verdad se pintó (por el alfa) con `aire` px de margen, y si queda más alta que la
    carta sola (`prop` = alto / ancho) le agrega aire transparente a los costados: Discord recorta lo que pasa de cierto
    alto (Dlx, 26/10/2026: «la parte de abajo en el discord se cortó un poco»). Con `carta` (dónde está la carta sola, en
    píxeles de la foto), lo que se sale por los costados se corta en `SALE_MAX` y se desvanece (`limitar()`)."""
    from PIL import Image
    im = Image.open(ruta).convert('RGBA')
    caja = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if not caja:
        return
    x0, y0, x1, y1 = max(0, caja[0] - aire), max(0, caja[1] - aire), min(im.width, caja[2] + aire), min(im.height, caja[3] + aire)
    x0, x1, ci, cd = limitar(x0, x1, carta)
    im = desvanecer(im.crop((x0, y0, x1, y1)), ci, cd, DESVANECE * carta[2] if carta else 0)
    w = im.width
    if prop and im.height / float(w) > prop:
        w = int(round(im.height / prop))
    if w != im.width:
        lienzo = Image.new('RGBA', (w, im.height), (0, 0, 0, 0))
        lienzo.alpha_composite(im, ((w - im.width) // 2, 0))
        im = lienzo
    im.save(ruta)


def subir(hechas):
    """Sube cada foto como `<clave>/<carta>-m.webp`: la quieta (PNG) convertida, la animada tal cual. Devuelve las que
    subieron."""
    import subir_cartas as SC
    s = SC.sesion()
    ok = []
    for (k, carta), ruta in hechas.items():
        clave_r2 = '%s/%s-m.webp' % (k, carta)
        r = subir_animada(s, ruta, clave_r2) if ruta.endswith('.webp') else SC.subir(s, ruta, clave_r2)
        if r[0]:
            ok.append((k, carta))
        else:
            print('   ⚠️ %s/%s no subió: %s' % (k, carta, r[1]))
    return ok


#: los marcos que se mueven (el brillo y los destellos de web/src/marcos.jsx). Si mañana se mueve otro, igual sale animado:
#: la página lo dice (`JS_QUIETAS`), sólo que se entera un poco más tarde
SE_MUEVEN = ('oro', 'embajador')


def se_mueve(m, efecto):
    """¿Se sabe de antemano que esa carta sale animada? Por su marco o por su efecto de la Tienda."""
    return bool(efecto) or bool(m) and str(m[0]).split(':')[-1] in SE_MUEVEN


def hace_falta(carta, cambiaron, valen):
    """¿Hay que volver a sacarle la foto a `carta`? Si cambió en esta tanda (`cambiaron`, `None` = todas) o si no tiene una
    que valga con el marco de hoy (`valen`)."""
    return cambiaron is None or carta in cambiaron or carta not in valen


def correr(quienes, simulacro=False, cambiaron=None):
    """Las fotos de `quienes` (nombres) que tienen marco puesto. Devuelve `{clave: {firma, cartas}}` para el objeto.
    `cambiaron` (`{nombre: {cartas}}`, lo que redibujó la tanda): sólo esas, y las que no tengan una foto que valga. ⚠️ Hasta
    el 24/12/2026 se refilmaban las cuatro de cada uno aunque hubiera cambiado una: un tercio de lo que se filmaba. El objeto
    las suma a las que ya tenía con la misma firma (`redibujoListo()`)"""
    pp = pases_publicos()
    pub, tp, valen = pp.get('m') or {}, pp.get('tp') or {}, pp.get('mi') or {}
    trabajos, firma, mueven = [], {}, set()
    for raw in quienes:
        k, sv, cc, cartas = datos_de(raw)
        m = pub.get(k)
        # 🃏 cada carta con SU efecto (28/11/2026): sin marco, sólo se fotografían las que llevan uno
        t = tp.get(k) or {}
        tc = firma_efectos(t)
        if not (m or tc) or not cartas:
            continue
        firma[k] = firma_de(m, tc)
        van = [c for c in cartas if (m or efecto_de(t, c))
               and hace_falta(c, None if cambiaron is None else cambiaron.get(raw) or (), valen.get(k) or ())]
        trabajos += [(k, c, sv, cc) for c in van]
        mueven |= {(k, c) for c in van if se_mueve(m, efecto_de(t, c))}
    if not trabajos:
        print('   🖼️ nadie con marco en esta tanda')
        return {}
    print('   🖼️ %d carta(s) con marco' % len(trabajos))
    hechas = fotos(trabajos, mueven)
    # 🔁 la que falló se prueba una vez más: desde que sólo se filman las que cambiaron, nadie la pediría hasta su próximo cambio
    # (si no salió ninguna, la página no contesta: insistir es perder el doble)
    otra = [t for t in trabajos if (t[0], t[1]) not in hechas]
    if otra and hechas:
        hechas.update(fotos(otra, mueven))
    if simulacro:
        print('   (simulacro: quedaron en %s)' % SALIDA)
        return {}
    subidas = subir(hechas)
    out = {}
    for k, c in subidas:
        out.setdefault(k, {'firma': firma[k], 'cartas': []})['cartas'].append(c)
    return out


def avisar(marcos):
    """Le dice al objeto qué cartas tienen su foto con marco, y con cuál (ver `redibujoListo()` en bot/avisos.js)."""
    if not marcos:
        return True
    import requests
    import fotos as F
    import clave_ciclo as CC
    from alertar import WORKER
    tok = F.env('DISCORD_TOKEN', obligatorio=False)
    if not tok:
        return False
    r = requests.post(WORKER + '/avisos/redibujo-listo', headers={'x-lg-ciclo': CC.clave(tok), 'content-type': 'application/json'},
                      data=json.dumps({'quienes': [], 'marcos': marcos}, ensure_ascii=False).encode('utf-8'), timeout=25)
    return r.status_code == 200


def _self_check():
    mal = 0

    def ok(c, t):
        nonlocal mal
        mal += not c
        print('   %s %s' % ('✅' if c else '🔴', t))

    print('\n══ LAS CARTAS CON MARCO ══\n')
    ok(set(CARTAS) == {'temporada', 'competitivo', 'pais', 'servidor'}, 'las cuatro cartas')
    ok(ESCALA * 300 == 900, 'la foto sale del mismo ancho que las cartas (900 px)')
    ok(repartir(list('abcde'), 4) == [['a', 'e'], ['b'], ['c'], ['d']] and repartir(['a'], 4) == [['a']] and repartir([], 4) == [[]],
       'se reparten parejo entre los procesos, sin perder ninguna')
    # ⚖️ y parejo en tiempo: tres animadas en tres procesos, y las quietas donde menos lleva
    ts = [(x, 'temporada', '', '') for x in 'abcdef']
    ps = repartir(ts, 3, {('b', 'temporada'), ('d', 'temporada'), ('f', 'temporada')})
    ok(sorted(sum(ps, [])) == ts and [p[0][0] for p in ps] == ['b', 'd', 'f'] and max(map(len, ps)) == 2,
       'las animadas, una en cada proceso y primero')
    ok(se_mueve(['prueba:oro', 'camiseta', 2], '') and se_mueve(['embajador', 'cadena'], '') and se_mueve(None, 'C1')
       and not se_mueve(['prueba:plata', 'camiseta'], '') and not se_mueve(None, ''), 'se sabe de antemano cuál se mueve')
    ok(hace_falta('pais', None, ['pais']) and hace_falta('pais', {'pais'}, ['pais']) and hace_falta('pais', set(), [])
       and not hace_falta('pais', {'temporada'}, ['pais', 'temporada']), 'sólo la que cambió, o la que no tiene foto que valga')
    # 🃏 la firma: igual a la de antes sin efecto (las fotos que ya están siguen valiendo) y con el efecto de la Tienda al final
    ok(firma_de(['plata', 'camiseta'], '') == 'plata|camiseta' and firma_de(['plata', 'camiseta'], 'C1') == 'plata|camiseta|C1'
       and firma_de(None, 'C1') == '-|-|C1' and firma_de(None, '') == '', 'la firma de la foto: el marco y el efecto de carta')
    # 🃏 cada efecto en su carta: la misma firma que bot/tienda.js (`t:C1,c:C30`), y el de antes ya no coincide
    ok(firma_efectos({'carta': 'C1'}) == 't:C1' and firma_efectos({'carta-comp': 'C30', 'carta': 'C1', 'aro': 'A1'}) == 't:C1,c:C30'
       and firma_efectos({}) == '' and efecto_de({'carta-pais': 'C9'}, 'pais') == 'C9' and efecto_de({'carta': 'C1'}, 'pais') == '',
       'los efectos de cada carta, en la firma y en la foto de esa carta')
    # 🎞️ la vuelta: justa cuando entra, y si no, cada animación da vueltas enteras con un ajuste chico
    ok(bucle([2200] * 14)[:2] == (2200, [1.0] * 14), 'un solo ritmo (C2: 2,2 s): cierra justo, sin ajuste')
    ok(bucle([1200, 1800])[:2] == (3600, [1.0, 1.0]), 'el mínimo común múltiplo, cuando entra')
    ok(bucle([]) == (0, [], 0.0) and bucle([0, 2200])[1][0] == 1.0, 'sin animaciones, sin vuelta; una sin duración no se toca')
    def enteras(ps):
        L, ks, aj = bucle(ps)
        return all(abs(k * L / p - round(k * L / p)) < 1e-6 for p, k in zip(ps, ks) if p >= 50), aj
    for nombre, ps, tope_aj in (('C15 (3 s y 2,6 s)', [3000, 2600], 0.08), ('el marco Embajador (5,5 s y 2,4 s)', [5500, 2400, 2400], 0.10),
                                ('C17 (21 ritmos de 2,4 a 3,7 s: en un confeti al azar, un 21 % no se nota)', [3700, 2400, 2800, 3100, 3500, 2500, 3200, 2700, 3600, 2600, 2900, 3400], 0.25),
                                ('C14 (la nebulosa de 16 s y destellos de 1,8)', [16000, 1800], 1.01)):
        e, aj = enteras(ps)
        ok(e and aj <= tope_aj, '%s: vueltas enteras, ajuste %.0f %%' % (nombre, aj * 100))
    # 📐 lo que se sale por los costados: la niebla (35 % por lado) se corta en `SALE_MAX`; el dragón (25 %) queda
    ok(limitar(0, 1035, [210, 20, 600, 850]) == (60, 960, True, True), 'la niebla se corta en un cuarto de carta por lado')
    ok(limitar(150, 906, [153, 20, 600, 850]) == (150, 903, False, True) and limitar(160, 760, [160, 0, 600, 850])[2:] == (False, False),
       'lo que apenas se sale no se toca')
    ok(limitar(0, 900, None) == (0, 900, False, False), 'sin saber dónde está la carta, no se corta nada')
    ok(ESCALA_ANIM <= ESCALA and TOPE_LARGO >= TOPE_LOOP and PESO_MAX > 10 ** 6, 'la animada: más chica que la quieta, y sus topes')

    # 🎞️ el holográfico (C1: 3,6 s ida y vuelta) a 20 cuadros por segundo, de 50 ms: a 10 iba a tirones (Drako, 28/11/2026)
    class _Pag:
        def __init__(self, pasos=False):
            self.pasos, self.ts = pasos, []

        def evaluate(self, js, arg=None):
            if arg is None:
                return self.pasos
            self.ts.append(arg[0])
            return None

        def screenshot(self, **_):
            return b'x'

    pg = _Pag()
    cs, ms = filmar(pg, {}, [7200])
    ok(len(cs) == 144 and ms == 50 and pg.ts[0] == 0 and pg.ts[-1] == 7150, 'el C1: 144 cuadros de 50 ms, y la vuelta cierra')
    ok(len(filmar(_Pag(), {}, [2200])[0]) == 44 and len(filmar(_Pag(True), {}, [5000])[0]) == 100,
       'las cortas y lo que va a saltos, también a 20')
    ok(FPS_LARGO >= 20 and FPS_MIN >= 12, 'las vueltas largas no vuelven a 10 cuadros por segundo')
    # 🔥 si lo horneado no sale idéntico, no se usa: se avisa y se filma como antes
    class _Otra(_Pag):
        puesto = False

        def screenshot(self, **_):
            from PIL import Image
            b = io.BytesIO(); Image.new('RGBA', (2, 2), (9, 9, 9, 9 + 99 * self.puesto)).save(b, 'PNG'); return b.getvalue()

    def horneada(cambia, falla=False):
        p = _Otra()

        def poner():
            p.puesto = cambia
            if falla:
                raise ValueError('no se pudo')
        try:
            return len(filmar(p, {}, [2200], poner)[0])
        except NoEsIgual:
            return 'como antes'
    from PIL import Image

    def cuadrito(px=0, nivel=0, tam=(40, 40)):
        im = Image.new('RGBA', tam, (90, 90, 90, 255))
        for i in range(px):
            im.putpixel((i % 40, i // 40), (90 + nivel, 90, 90, 255))
        b = io.BytesIO()
        im.save(b, 'PNG')
        return b.getvalue()
    ok(iguales(cuadrito(), cuadrito(RUIDO_PX, RUIDO_NIVEL)) and not iguales(cuadrito(), cuadrito(RUIDO_PX + 1, 1))
       and not iguales(cuadrito(), cuadrito(1, RUIDO_NIVEL + 1)) and not iguales(cuadrito(), cuadrito(tam=(40, 41))),
       'dos cuadros son iguales salvo el ruido de siempre')
    ok(horneada(False) == 44 and horneada(True) == 'como antes' and horneada(False, True) == 'como antes',
       'lo horneado se usa sólo si sale idéntico')
    # ⏱️ una cámara que no contesta no cuelga el proceso (y con un Playwright sin tope, la foto sale igual)
    from playwright.sync_api import TimeoutError as Tarde

    class _Nueva:
        def send(self, que, params, *, timeout=None):
            if params or not timeout:
                raise Tarde('tarde')
            return 'foto'

    class _Vieja:
        def send(self, que, params):
            return 'foto'

    def pedida(cdp, params):
        try:
            return pedir(cdp, 'x', params)
        except NoEsIgual:
            return 'como antes'
    ok(pedida(_Nueva(), {}) == pedida(_Vieja(), {}) == 'foto' and pedida(_Nueva(), {'tarda': 1}) == 'como antes',
       'una foto que no llega se corta, y esa carta se filma como antes')
    # y la animada se arma de verdad: dos cuadros distintos → un WebP animado con transparencia
    try:
        import tempfile
        cs = []
        for c in ((255, 0, 0, 255), (0, 0, 255, 255), (0, 255, 0, 255)):
            # con un borde suave, como el de una carta de verdad: con transparencia de todo o nada, Pillow (12.3) arma
            # el WebP animado SIN alfa y lo transparente sale negro (`animada()` lo frena: no la sube)
            im = Image.new('RGBA', (90, 120), (0, 0, 0, 0))
            im.paste(Image.new('RGBA', (62, 92), c[:3] + (110,)), (14, 14))
            im.paste(Image.new('RGBA', (60, 90), c), (15, 15))
            b = io.BytesIO(); im.save(b, 'PNG'); cs.append(b.getvalue())
        ruta = os.path.join(tempfile.mkdtemp(), 'x.webp')
        n = animada((cs[:2], 100), 1.5, ruta)
        im = Image.open(ruta)
        ok(n == 2 and getattr(im, 'is_animated', False) and im.mode == 'RGBA', 'el WebP animado sale con sus cuadros y su transparencia')
        # ⚡ por dónde empieza a comprimir no cambia el archivo que queda, pese lo que pese
        def queda(tope, pesada):
            global PESO_MAX, parece_pesada
            antes = PESO_MAX, parece_pesada
            PESO_MAX, parece_pesada = tope, lambda *_: pesada
            try:
                animada((cs * 4, 100), 1.5, ruta)
                with open(ruta, 'rb') as f:
                    return f.read()
            finally:
                PESO_MAX, parece_pesada = antes
        pesa = [len(queda(t, False)) for t in (10 ** 7, 1)]
        topes = [10 ** 7, 1] + list(range(min(pesa), max(pesa) + 60, max(1, (max(pesa) - min(pesa)) // 8)))
        ok(all(queda(t, True) == queda(t, False) for t in topes) and len({queda(t, True) for t in topes}) > 1,
           'empezar por la calidad 60 o por la 75 deja el mismo archivo')
    except Exception as e:                               # noqa: BLE001
        ok(False, 'el WebP animado: %s' % str(e)[:80])
    print('\n   %s' % ('todo bien' if not mal else '🔴 %d mal' % mal))
    return 1 if mal else 0


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if '--auto' in sys.argv:
        return _self_check()
    q = sys.argv[sys.argv.index('--quienes') + 1] if '--quienes' in sys.argv else ''
    from redibujo import nombres
    m = correr(nombres(q), '--simulacro' in sys.argv)
    if '--simulacro' in sys.argv:
        return 0
    return 0 if avisar(m) else 1


if __name__ == '__main__':
    sys.exit(main())
