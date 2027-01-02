# De dónde salen las capas que una página le manda a la gráfica, en un celular: agrupadas por pieza y por motivo
import collections, json, os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'https://underlegends.pages.dev')
RUTAS = sys.argv[1:] or ['tienda', '', 'r/makmah', 'pase']
with sync_playwright() as p:
    for h in RUTAS:
        b = p.chromium.launch()
        c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=3, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/New_York')
        c.add_init_script("try{localStorage.setItem('lg:listo','1');localStorage.setItem('lg:tuto','{\"c\":{\"x\":1}}')}catch(e){}")
        g = c.new_page(); s = c.new_cdp_session(g); ult = {}
        s.on('LayerTree.layerTreeDidChange', lambda e: ult.update({'v': e.get('layers')}) if e.get('layers') else None)
        try:
            g.goto(BASE + '/?puerta=no#/' + h, wait_until='domcontentloaded', timeout=60000); g.wait_for_timeout(5500); s.send('DOM.enable'); s.send('LayerTree.enable')
            alto = g.evaluate("()=>document.documentElement.scrollHeight"); y = 0; filas = []; peor = (0, [], 0)
            while y < min(alto, 16000):
                g.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); g.wait_for_timeout(450); L = [dict(x) for x in (ult.get('v') or [])]
                filas.append((y, len(L), sum(1 for x in L if x.get('drawsContent'))))
                if len(L) > peor[0]:
                    G = collections.Counter(); A = collections.Counter(); Q = {}
                    for x in L:
                        n = '?'; r = ''
                        if x.get('backendNodeId') is not None:
                            try:
                                d = s.send('DOM.describeNode', {'backendNodeId': x['backendNodeId']})['node']; a = d.get('attributes') or []
                                n = d['nodeName'].lower() + '.' + (a[a.index('class') + 1][:40] if 'class' in a else '')
                            except Exception: n = '(se fue)'
                        try: r = ','.join(s.send('LayerTree.compositingReasons', {'layerId': x['layerId']}).get('compositingReasonIds') or [])[:110]
                        except Exception: r = '(se fue)'
                        k = (n, r); G[k] += 1; A[k] += x['width'] * x['height'] * 36 / 1048576 if x.get('drawsContent') else 0; Q[k] = (x['width'], x['height'])
                    peor = (len(L), [(k, v, A[k], Q[k]) for k, v in G.most_common(45)], y)
                y += 800
            print('\n/%s · alto %d · capas por altura: %s' % (h, alto, ' '.join('%d:%d/%d' % f for f in filas)), flush=True)
            print('   peor: %d capas en y=%d' % (peor[0], peor[2]))
            for (n, r), v, a, q in peor[1]: print('   %4d  %6.1f MB  %sx%s  %s  [%s]' % (v, a, q[0], q[1], n, r))
            an = g.evaluate("""()=>{const r=document.querySelector('#inicio-nuevo')?.shadowRoot||document,m=new Map();for(const a of (r.getAnimations?r.getAnimations():document.getAnimations({subtree:true}))){const e=a.effect&&a.effect.target;if(!e)continue;const k=(a.animationName||a.transitionProperty||'js')+' '+a.playState+' '+(e.className&&e.className.split?e.className.split(' ').slice(0,2).join('.'):e.tagName)+(a.effect.pseudoElement||'');m.set(k,(m.get(k)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]).slice(0,30)}""")
            print('   movimientos vivos:', json.dumps(an, ensure_ascii=False)[:1800], flush=True)
        except Exception as e: print('/' + h, 'EXC', str(e)[:300].replace('\n', ' '), flush=True)
        b.close()
