# -*- coding: utf-8 -*-
"""🇬🇧 LOS TEXTOS DE LA PÁGINA QUE FALTAN EN INGLÉS (la vista `/en`, web/src/ingles.js).

    python herramientas/textos_ingles.py            recorre la página publicada y deja salida_ingles/faltan.json
    python herramientas/textos_ingles.py --local    con lo construido acá (bot/paginas/inicio), sobre la página publicada
    python herramientas/textos_ingles.py --cel      a ancho de teléfono: tiene textos que la compu no muestra (se suma a lo otro)
    python herramientas/textos_ingles.py --auto     self-check: el diccionario tiene los mismos huecos en cada lado
    python herramientas/textos_ingles.py --toca     además toca los botones y junta lo que abren. SÓLO contra un servidor de
                                                    prueba en esta PC (LG_WEB_RAIZ=http://127.0.0.1:…): en la publicada no se toca nada

Con --parte 1/3 recorre un tercio de las páginas (se corren varias a la vez) y deja `faltan_1.json`, `faltan_2.json`…

Recorre cada página como alguien que ya vino (sin intro), EN CASTELLANO, y junta cada texto del shadow root (y los
`placeholder`, `title` y `aria-label`, y el título de la pestaña) como CLAVE: corre en la página el mismo
web/src/ingles_base.js que usa el traductor, con los nombres del lobby, así una clave de acá es la misma que busca la
página. Un texto con « · » deja también cada parte. Lo que no está en web/src/ingles.json va a `faltan.json`, con un
ejemplo y las páginas donde salió, para traducirlo.

⚠️ El diccionario lleva `{n}` (un número), `{p}` (un nombre de la Liga), `{f}` (una fecha) y `{d}` (un día de la semana) en los MISMOS lugares en los dos lados: una
traducción con un hueco de más o de menos no se usa (`rellenar()` devuelve `null`) y el texto queda en castellano.
"""
import io
import json
import os
import re
import sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIC = os.path.join(BASE, 'web', 'src', 'ingles.json')
BASE_JS = os.path.join(BASE, 'web', 'src', 'ingles_base.js')
SALIDA = os.path.join(BASE, 'salida_ingles')
WEB = os.environ.get('LG_WEB_RAIZ') or 'https://underlegends.pages.dev'
RUTAS = ['/freestyle-rap/' + r for r in (
    '', 'entrada', 'ranking', 'ranking/competitivo', 'ranking/duelos', 'ranking/podios', 'ranking/rachas', 'ranking/paises',
    'ranking/crews', 'ranking/mw', 'ranking/actividad', 'ranking/global', 'eventos', 'llave/660', 'llave/652', 'ligas',
    'ligas/fmh-espana', 'ligas/snake-generations', 'competencias', 'salon', 'mes', 'tarjetas', 'tienda', 'pase', 'pase/premium',
    'pase/misiones', 'comunidad', 'publicaciones', 'rival', 'invitar', 'crews', 'crew/Follombia', 'videos', 'socios',
    'socios/sumar', 'sv/FFA', 'sv/DDF', 'pais/ar', 'pais/co', 'r/makmah', 'r/oasis', 'r/erian', 'r/pichulamc', 'global',
    'plazas', 'guia', 'votar', 'avisos', 'soporte', 'colabora', 'postula', 'cambios')] + [
    '/cuenta', '/cuenta/publico', '/cuenta/tuyo', '/cuenta/inventario', '/cuenta/verificar', '/ajustes', '/freestyle-rap/tag']

JUNTAR = r"""async () => {
  // los nombres, una vez por página: se vuelve a juntar después de cada toque
  const pide = (u) => fetch(u, { headers: { accept: 'application/json' } }).then((r) => r.json()).catch(() => null);
  if (!window.__rxEn) { const [L, C] = await Promise.all([pide('/api/lobby'), pide('/api/caras')]); if (L && !Array.isArray(L.avs) && C) L.avs = C.avs; window.__rxEn = rxHuecos(nombresDe(L)); }
  const rx = window.__rxEn;
  const out = {};
  const anotar = (crudo) => {
    const t = String(crudo).replace(/\s+/g, ' ').trim();
    if (!t || !/\p{L}/u.test(t)) return;
    const todo = [t].concat(t.includes(' · ') ? t.split(' · ') : []);
    for (const x of todo) {
      if (enDic(window.__dic, x, rx) != null) continue;      // la página ya lo traduce
      const c = conFechas(x), { k } = normalizar(c ? c.t : x, rx);
      if (/\p{L}/u.test(k.replace(/\{[npfd]\}/g, '')) && !out[k]) out[k] = x;
    }
  };
  const pasear = (n) => {
    const w = document.createTreeWalker(n, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let x;
    while ((x = w.nextNode())) {
      if (x.nodeType === 3) {
        const p = x.parentElement;
        if (!p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName)) continue;
        anotar(x.nodeValue);
      } else {
        for (const a of ['placeholder', 'title', 'aria-label']) { const v = x.getAttribute(a); if (v) anotar(v); }
        if (x.shadowRoot) pasear(x.shadowRoot);
      }
    }
  };
  const h = document.querySelector('#inicio-nuevo');
  if (h && h.shadowRoot) pasear(h.shadowRoot);
  anotar(document.title);
  return out;
}"""


def leer_dic():
    try:
        with io.open(DIC, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def huecos(t):
    return tuple(len(re.findall(r'\{%s\}' % x, t)) for x in 'npfd')


#: lo que se puede tocar a la vista (con una ventana abierta, sólo lo de ella), y uno por su lugar en la lista
TOCABLES = r"""(i) => { const R = document.querySelector('#inicio-nuevo').shadowRoot;
  const ve = (e) => { const b = e.getBoundingClientRect(), c = getComputedStyle(e); return b.width > 3 && b.height > 3 && c.visibility !== 'hidden' && !e.disabled && !e.closest('[hidden],[inert]'); };
  const sig = (e) => { let s = '', x = e; for (let n = 0; x && x.nodeType === 1 && n < 4; n++) { s = x.tagName + '.' + [...x.classList].filter((c) => !/^(on|ya|va|act|mio|sel)$/.test(c)).slice(0, 2).join('.') + '>' + s; x = x.parentElement; } return s; };
  const d = [...R.querySelectorAll('dialog[open],[aria-modal="true"]')].filter(ve).pop() || R;
  const todos = [...d.querySelectorAll('button,summary,[role=button],[role=tab]')].filter(ve);
  if (i == null) return todos.map((e) => sig(e) + '|' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 24));
  const e = todos.find((x) => sig(x) + '|' + (x.innerText || x.getAttribute('aria-label') || '').trim().slice(0, 24) === i); if (!e) return false; e.click(); return true; }"""


def tocar(pg, anotar, seg):
    """Toca cada botón distinto (dos por forma) y junta lo que abre; si se fue de la página, vuelve"""
    import time
    fin, base, vistos, forma = time.time() + seg, pg.url, set(), {}
    cola = [(None, k) for k in pg.evaluate(TOCABLES, None)]
    while cola and time.time() < fin:
        antes, k = cola.pop(0)
        f = k.split('|')[0]
        if (antes, k) in vistos or forma.get(f, 0) >= 3:
            continue
        vistos.add((antes, k))
        forma[f] = forma.get(f, 0) + 1
        try:
            if pg.url != base:
                pg.goto(base, wait_until='domcontentloaded')
                pg.wait_for_timeout(1500)
            else:
                for _ in range(2):
                    pg.keyboard.press('Escape')
                    pg.wait_for_timeout(80)
            if antes and not pg.evaluate(TOCABLES, antes):
                continue
            if antes:
                pg.wait_for_timeout(350)
            ya = set(pg.evaluate(TOCABLES, None))
            if not pg.evaluate(TOCABLES, k):
                continue
            pg.wait_for_timeout(450)
            anotar()
            if not antes and pg.url == base:
                cola += [(k, x) for x in pg.evaluate(TOCABLES, None) if x not in ya]
        except Exception:      # se fue de la página en el medio: la próxima vuelta la abre de nuevo
            pg.wait_for_timeout(300)


def recorrer(local=False, cel=False, toca=False, rutas=None):
    from playwright.sync_api import sync_playwright
    # ⚠️ Playwright corre el init script en su propio ámbito: las funciones se cuelgan de `window` a mano
    js = (io.open(BASE_JS, encoding='utf-8').read().replace('export function ', 'function ').replace('export const ', 'const ')
          + '\nwindow.rxHuecos = rxHuecos; window.normalizar = normalizar; window.nombresDe = nombresDe; window.conFechas = conFechas; window.enDic = buscar;'
          + '\nwindow.__dic = ' + json.dumps(leer_dic(), ensure_ascii=False) + ';')
    claves = {}
    ini = os.path.join(BASE, 'bot', 'paginas', 'inicio')
    with sync_playwright() as p:
        br = p.chromium.launch()
        # ⚠️ el teléfono tiene textos propios (el menú de tu cuenta, los consejos de la barra de abajo): se recorre aparte, con --cel
        op = dict(locale='es-ES', reduced_motion='reduce')
        quien = os.environ.get('LG_PRUEBA', '')      # sólo el servidor de prueba conoce esta cabecera
        if quien:
            op['extra_http_headers'] = {'x-prueba': quien}
        ctx = (br.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, **op) if cel
               else br.new_context(viewport={'width': 1440, 'height': 900}, **op))
        # alguien que ya vino, en castellano: sin la pantalla de carga larga, sin bienvenida ni tutorial
        ctx.add_init_script("""try { const n = Date.now(); localStorage.removeItem('lg:lang'); localStorage.setItem('lg:visita', String(n));
          localStorage.setItem('lg:carga', String(n)); localStorage.setItem('lg:tuto', JSON.stringify({t: n - 90 * 864e5, nuevo: false,
          tour: 'fin', pasos: 'fin', c: {}, notas: {}, bienv: true})); localStorage.setItem('lg:listo', '1');
          localStorage.setItem('lg:ajx', JSON.stringify({callado: 1})); } catch (e) {}""")
        if quien:
            ctx.add_init_script("try { localStorage.setItem('lg:dc', JSON.stringify({id: '%s', n: 'prueba', clave: '%s'})); } catch (e) {}"
                                % (os.environ.get('LG_PRUEBA_ID', ''), quien))
        ctx.add_init_script(js)
        if local:
            def servir(route, req):
                nom = req.url.split('/inicio/', 1)[1].split('?')[0]
                f = os.path.join(ini, *nom.split('/'))
                if os.path.isfile(f):
                    ct = 'text/css' if f.endswith('.css') else 'font/woff2' if f.endswith('.woff2') else 'application/javascript'
                    route.fulfill(path=f, headers={'content-type': ct, 'cache-control': 'no-store'})
                else:
                    route.continue_()
            ctx.route('**/inicio/**', servir)
        pg = ctx.new_page()
        ctx.on('page', lambda x: x.close() if x is not pg else None)

        def anotar(r):
            for k, ej in pg.evaluate(JUNTAR).items():
                c = claves.setdefault(k, {'ej': ej, 'pags': []})
                if r not in c['pags']:
                    c['pags'].append(r)
        for r in (rutas or RUTAS):
            try:
                pg.goto(WEB + r, wait_until='domcontentloaded', timeout=60000)
                pg.wait_for_timeout(4000)
                for _ in range(6):
                    pg.mouse.wheel(0, 2200)
                    pg.wait_for_timeout(250)
                anotar(r)
                if toca:
                    pg.evaluate('() => scrollTo(0, 0)')
                    tocar(pg, lambda: anotar(r), 25)
            except Exception as e:
                print('  ⚠️ %s: %s' % (r, str(e).split('\n')[0][:120]))
            print('  %-38s %5d claves en total' % (r, len(claves)), flush=True)
        br.close()
    return claves


def _self_check():
    malos = 0

    def ok(c, que):
        nonlocal malos
        print('  %s %s' % ('✅' if c else '❌', que))
        if not c:
            malos += 1
    d = leer_dic()
    mal = [k for k, v in d.items() if not isinstance(v, str) or huecos(k) != huecos(v)]
    ok(not mal, 'cada traducción tiene los mismos huecos que su clave ({n} números, {p} nombres, {f} fechas, {d} días): %d de %d%s'
       % (len(d) - len(mal), len(d), (' — mal: ' + ' | '.join(mal[:3])) if mal else ''))
    vacias = [k for k, v in d.items() if isinstance(v, str) and not v.strip()]
    ok(not vacias, 'ninguna traducción vacía')
    js = io.open(BASE_JS, encoding='utf-8').read()
    ok("'{p}'" in js and "'{n}'" in js, 'ingles_base.js arma las claves con {p} y {n}, como el diccionario')
    print('\n%s' % ('✅ el diccionario en inglés' if not malos else '❌ %d falla(s)' % malos))
    return 1 if malos else 0


def main():
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except AttributeError:
        pass
    if '--auto' in sys.argv:
        return _self_check()
    toca = '--toca' in sys.argv
    if toca and '//127.0.0.1' not in WEB and '//localhost' not in WEB:
        print('--toca es sólo contra un servidor de prueba en esta PC (LG_WEB_RAIZ)')
        return 2
    rutas, sufijo = RUTAS, ''
    if '--parte' in sys.argv:
        a, b = (int(x) for x in sys.argv[sys.argv.index('--parte') + 1].split('/'))
        rutas, sufijo = RUTAS[a - 1::b], '_%d' % a
    sufijo += ('_cel' if '--cel' in sys.argv else '') + ('_' + os.environ['LG_PRUEBA'] if os.environ.get('LG_PRUEBA') else '')
    claves = recorrer(local='--local' in sys.argv, cel='--cel' in sys.argv, toca=toca, rutas=rutas)
    d = leer_dic()
    faltan = [{'k': k, 'ej': v['ej'], 'pags': v['pags']} for k, v in sorted(claves.items()) if k not in d]
    os.makedirs(SALIDA, exist_ok=True)
    with io.open(os.path.join(SALIDA, 'faltan%s.json' % sufijo), 'w', encoding='utf-8') as f:
        json.dump(faltan, f, ensure_ascii=False, indent=0)
    print('\n  %d textos sin inglés → salida_ingles/faltan%s.json' % (len(faltan), sufijo))
    return 0


if __name__ == '__main__':
    sys.exit(main())
