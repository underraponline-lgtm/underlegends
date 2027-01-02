# La Tienda en un celular lento, antes y ahora: cuántas capas lleva, cuánto trabaja al bajar y si se ve igual
import io, json, os, re, time
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
def rss(tipo):
    s = 0
    for p in os.listdir('/proc'):
        if not p.isdigit(): continue
        try:
            c = open('/proc/%s/cmdline' % p, 'rb').read().decode('utf8', 'replace')
            if '--type=' + tipo in c: s += int(re.search(r'VmRSS:\s+(\d+)', open('/proc/%s/status' % p).read()).group(1)) / 1024
        except Exception: pass
    return round(s)
TOT = {}
with sync_playwright() as p:
    for ruta in os.environ.get('RUTAS', 'tienda').split(','):
        for ver, base in (('antes', os.environ['ANTES']), ('ahora', os.environ['AHORA'])):
            b = p.chromium.launch()
            c = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='es-MX', timezone_id='America/New_York')
            c.add_init_script("try{localStorage.setItem('lg:listo','1');localStorage.setItem('lg:tuto','{\"c\":{\"x\":1}}')}catch(e){}")
            g = c.new_page(); g.set_default_timeout(60000); er = []; g.on('pageerror', lambda e: er.append(str(e)[:160])); s = c.new_cdp_session(g); L = {}
            s.on('LayerTree.layerTreeDidChange', lambda e: L.update({'v': e.get('layers')}) if e.get('layers') else None)
            try:
                g.goto(base + '/?puerta=no#/' + ruta, wait_until='domcontentloaded'); g.wait_for_timeout(9000); alto = g.evaluate("()=>document.documentElement.scrollHeight"); y = 0
                while y < alto: g.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); g.wait_for_timeout(350); y += 600
                s.send('DOM.enable'); s.send('LayerTree.enable'); filas = []; y = 0; alto = g.evaluate("()=>document.documentElement.scrollHeight")
                while y < min(alto, 9000): g.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); g.wait_for_timeout(700); filas.append(len(L.get('v') or [])); y += 900
                s.send('LayerTree.disable'); vivas = g.evaluate("()=>{const r=document.querySelector('#inicio-nuevo').shadowRoot,a=r.getAnimations();return [a.length,a.filter(x=>x.playState==='running').length,a.filter(x=>x.playState==='paused').length]}")
                print('/%s %s · alto %d · capas al bajar: %s (mayor %d) · animaciones [todas, andando, en pausa]: %s · página %d MB, gráfica %d MB' % (ruta, ver, alto, ' '.join(map(str, filas)), max(filas), vivas, rss('renderer'), rss('gpu-process')), flush=True)
                # lo que se ve, ¿se mueve igual? cuántas andan en cada altura, bajando y volviendo a subir
                AND = "()=>{const r=document.querySelector('#inicio-nuevo').shadowRoot;return r.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getTiming().iterations===Infinity).map(a=>{const e=a.effect.target,b=e.getBoundingClientRect();return [a.animationName+(a.effect.pseudoElement||''),Math.round(a.currentTime||0)]})}"
                baja = []; 
                for y in list(range(0, 7200, 600)) + list(range(6600, -1, -600)):
                    g.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); g.wait_for_timeout(700); A = g.evaluate(AND); g.wait_for_timeout(250); B2 = g.evaluate(AND)
                    baja.append((len(A), sum(1 for p0, p1 in zip(A, B2) if p1[1] > p0[1])))
                print('   andando en cada altura (y cuántas avanzan):', ' '.join('%d/%d' % x for x in baja), flush=True); TOT.setdefault(ruta, []).append([x[0] for x in baja])
                g.evaluate("()=>scrollTo({top:0,behavior:'instant'})"); g.wait_for_timeout(1500); s.send('Performance.enable'); s.send('Emulation.setCPUThrottlingRate', {'rate': 4})
                met = lambda: {x['name']: x['value'] for x in s.send('Performance.getMetrics')['metrics']}
                for vez in (1, 2):
                    g.evaluate("()=>{const D=window.__d=[];let u=performance.now();const f=t=>{D.push(t-u);u=t;window.__r=requestAnimationFrame(f)};window.__r=requestAnimationFrame(f)}"); m0 = met(); t0 = time.time()
                    for k in range(3): s.send('Input.synthesizeScrollGesture', {'x': 195, 'y': 600, 'yDistance': -2400, 'speed': 1200, 'gestureSourceType': 'touch'})
                    m1 = met(); T = time.time() - t0; D = g.evaluate("()=>{cancelAnimationFrame(window.__r);return window.__d.slice(1)}"); D.sort()
                    q = lambda f: D[min(len(D) - 1, int(len(D) * f))] if D else 0
                    print('   vuelta %d: %.1f s · cuadros %d (%.0f por segundo) · el del medio %.0f ms, el peor 5 %% %.0f ms · trabajo de la página %.1f s (estilos %.2f, acomodar %.2f, programa %.2f)' % (vez, T, len(D), len(D) / T, q(.5), q(.95), m1['TaskDuration'] - m0['TaskDuration'], m1['RecalcStyleDuration'] - m0['RecalcStyleDuration'], m1['LayoutDuration'] - m0['LayoutDuration'], m1['ScriptDuration'] - m0['ScriptDuration']), flush=True)
                    g.evaluate("()=>scrollTo({top:0,behavior:'instant'})"); g.wait_for_timeout(1500)
                print('   errores:', er or 'ninguno', flush=True)
            except Exception as e: print(ruta, ver, 'EXC', str(e)[:300], er, flush=True)
            b.close()
for k, v in TOT.items(): print('¿se mueve lo mismo en /%s?' % k, 'sí' if len(v) == 2 and v[0] == v[1] else 'NO')
