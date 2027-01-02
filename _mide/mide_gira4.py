# La gira en 3D del Pase, antes y ahora: cuánta memoria pide y si se ve igual (cuadro contra cuadro, con el movimiento apagado)
import io, json, os, re, sys, time
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
SAL = os.environ.get('SAL', 'sal'); os.makedirs(SAL, exist_ok=True)
GL = """(()=>{const M={buf:0,tex:0};window.__gl=M;for(const C of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){if(!C)continue;const P=C.prototype,B=new WeakMap(),X=new WeakMap(),cur={};
const w=(n,f)=>{const o=P[n];if(!o)return;P[n]=function(...a){const r=o.apply(this,a);try{f(a)}catch(e){}return r}};
w('bindBuffer',a=>{cur['b'+a[0]]=a[1]});w('bufferData',a=>{const b=cur['b'+a[0]],z=typeof a[1]=='number'?a[1]:(a[1]&&a[1].byteLength)||0;M.buf+=z-(B.get(b)||0);B.set(b,z)});w('deleteBuffer',a=>{if(B.has(a[0])){M.buf-=B.get(a[0]);B.delete(a[0])}});
w('bindTexture',a=>{cur['t'+(a[0]==3553?0:1)]=a[1]});const pon=(k,z)=>{const t=cur['t'+(k.startsWith('3553')?0:1)];let m=X.get(t);if(!m)X.set(t,m={});M.tex+=z-(m[k]||0);m[k]=z};
w('texImage2D',a=>{let W,H;if(a.length>=9){W=a[3];H=a[4]}else{const s=a[5];W=s.naturalWidth||s.videoWidth||s.width;H=s.naturalHeight||s.videoHeight||s.height}pon(a[0]+':'+a[1],W*H*4)});
w('generateMipmap',a=>{const t=cur['t'+(a[0]==3553?0:1)],m=X.get(t)||{};let s=0;for(const k in m)if(/:0$/.test(k))s+=m[k];pon(a[0]+':mip',s/3)});w('deleteTexture',a=>{const m=X.get(a[0]);if(m){for(const k in m)M.tex-=m[k];X.delete(a[0])}})}})()"""
def rss(tipo):
    s = 0
    for p in os.listdir('/proc'):
        if not p.isdigit(): continue
        try:
            c = open('/proc/%s/cmdline' % p, 'rb').read().decode('utf8', 'replace')
            if '--type=' + tipo in c: s += int(re.search(r'VmRSS:\s+(\d+)', open('/proc/%s/status' % p).read()).group(1)) / 1024
        except Exception: pass
    return round(s)
CASOS = [('cel', 390, 844, 3, True), ('pc', 1366, 768, 1, False)]
DC = {'id': '100000000000000001', 'n': 'Prueba', 'rapero': 'Makmah', 'clave': 'makmah', 'cs': ['temporada', 'servidor'], 'bl': [], 'ev': 1, 'sv': 'FFA', 'cc': 'mx', 'svs': []}
R = {}
with sync_playwright() as p:
    for cas, W, H, D, m in [x for x in CASOS if os.environ.get('CASO', x[0]) == x[0]]:
        for ver, base in (('antes', os.environ['ANTES']), ('ahora', os.environ['AHORA'])):
            b = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
            c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=D, is_mobile=m, has_touch=m, locale='es-MX', timezone_id='America/New_York', reduced_motion='reduce')
            c.add_init_script(GL + ";try{localStorage.setItem('lg:listo','1');localStorage.setItem('lg:tuto','{\"c\":{\"x\":1}}');localStorage.setItem('lg:dc',%s);localStorage.setItem('lg:yo','\"makmah\"')}catch(e){}" % json.dumps(json.dumps(DC)))
            def r2(r):
                try: x = r.fetch(); r.fulfill(response=x, headers={**x.headers, 'access-control-allow-origin': '*'})
                except Exception: r.abort()
            c.route('https://*.r2.dev/**', r2)
            c.route('**/api/**', lambda r: r.abort() if r.request.method != 'GET' else r.continue_())
            g = c.new_page(); g.set_default_timeout(60000); er = []; mal = []; g.on('response', lambda r: mal.append('%d %s' % (r.status, r.url[-60:])) if r.status >= 400 else None); g.on('requestfailed', lambda r: mal.append('corte %s %s' % (r.failure, r.url[-60:])) if 'webp' in r.url else None); g.on('pageerror', lambda e: er.append(str(e)[:160])); g.on('crash', lambda *_: er.append('SE CERRÓ'))
            q = "document.querySelector('#inicio-nuevo').shadowRoot"
            try:
                g.goto(base + '/?puerta=no#/pase', wait_until='domcontentloaded'); g.wait_for_timeout(6000); m0 = rss('renderer')
                g.evaluate("()=>%s.querySelector('#m3').scrollIntoView({block:'center',behavior:'instant'})" % q); t = time.time()
                g.wait_for_function("()=>/ (ok|sin)/.test(%s.querySelector('#m3').className)" % q, timeout=120000); ok = time.time() - t
                est = g.evaluate("()=>%s.querySelector('#m3').className" % q); fotos = []; toq = []
                for i in range(6):
                    g.evaluate("i=>%s.querySelectorAll('.ps-fe button')[i].click()" % q, i); g.wait_for_timeout(9000 if i else 6000)
                    g.evaluate("()=>%s.querySelector('#m3').scrollIntoView({block:'center',behavior:'instant'})" % q); g.wait_for_timeout(700)
                    r = g.evaluate("()=>{const b=%s.querySelector('#m3 canvas').getBoundingClientRect();return [b.left,b.top,b.width,b.height]}" % q)
                    im = Image.open(io.BytesIO(g.screenshot(clip={'x': max(0, r[0]), 'y': max(0, r[1]), 'width': min(W, r[2]), 'height': min(H - max(0, r[1]), r[3])}))).convert('RGB'); im.save('%s/%s_%s_%d.png' % (SAL, cas, ver, i)); fotos.append(im)
                    if i in (1, 4):                     # tocar la escena: los mismos puntos tienen que contestar lo mismo
                        for fx, fy in ((.2, .55), (.35, .5), (.5, .62), (.65, .5), (.8, .55), (.5, .3), (.3, .75), (.7, .75)):
                            g.mouse.click(r[0] + r[2] * fx, r[1] + r[3] * fy); g.wait_for_timeout(900)
                            toq.append(g.evaluate("()=>{const r=%s,m=r.querySelector('#m3');return (m.classList.contains('ce')?'cerca ':'')+r.querySelector('.m3-mv span').textContent}" % q)); g.keyboard.press('Escape'); g.evaluate("()=>{const v=%s.querySelector('.m3-vo');if(v&&!v.hidden)v.click()}" % q); g.wait_for_timeout(500)
                z = g.evaluate('()=>__gl'); mg = rss('renderer'); R[cas, ver] = (fotos, toq); alto = g.evaluate("()=>document.documentElement.scrollHeight"); y = 0
                while y < alto: g.evaluate("y=>scrollTo({top:y,behavior:'instant'})", y); g.wait_for_timeout(250); y += 600
                for s0 in ('.ps-p2', '.ps-sc'):
                    l = g.locator(s0)
                    if not l.count(): print('   falta', s0); continue
                    l.first.scroll_into_view_if_needed()
                    for _ in range(40):
                        I = l.first.evaluate("e=>[...e.querySelectorAll('img')].map(i=>[i.currentSrc.split('/').slice(-2).join('/'),i.complete,i.naturalWidth,Math.round(i.getBoundingClientRect().width)])")
                        if all(x[1] and x[2] for x in I): break
                        g.wait_for_timeout(300)
                    print('   ', s0, ver, I, flush=True); g.wait_for_timeout(1200); im = Image.open(io.BytesIO(l.first.screenshot())).convert('RGB'); im.save('%s/%s_%s_%s.png' % (SAL, cas, ver, s0[1:])); fotos.append(im)
                print('   entera: proceso de la página %d MB (con la gira %d) · imágenes sueltas %s' % (rss('renderer'), mg, g.evaluate("()=>{const r=%s,v=new Map();r.querySelectorAll('img').forEach(i=>{if(i.complete&&i.naturalWidth)v.set(i.currentSrc,i.naturalWidth*i.naturalHeight*4/1048576)});return v.size+' de '+Math.round([...v.values()].reduce((a,b)=>a+b,0))+' MB'}" % q)), flush=True)
                print('   cuenta puesta:', g.evaluate("()=>!!localStorage.getItem('lg:dc')"), '· fallos de red:', [x for x in mal if '/api/' not in x][:8], flush=True)
                print('%-4s %-6s %s · listo en %.1f s · en la gráfica: piezas %.1f MB, imágenes %.1f MB · página %d -> %d MB · proceso de la gráfica %d MB · %s' % (cas, ver, est, ok, z['buf'] / 1048576, z['tex'] / 1048576, m0, rss('renderer'), rss('gpu-process'), er or 'sin errores'), flush=True)
            except Exception as e: print(cas, ver, 'EXC', str(e)[:300], er, flush=True)
            b.close()
        if (cas, 'antes') in R and (cas, 'ahora') in R:
            (a, ta), (b2, tb) = R[cas, 'antes'], R[cas, 'ahora']
            for i, (x, y) in enumerate(zip(a, b2)):
                if x.size != y.size: print('   ', cas, i + 1, 'otro tamaño', x.size, y.size); continue
                d = ImageChops.difference(x, y).convert('L'); h = d.histogram(); n = sum(h)
                print('   %s foto %d: distintos %.3f %% · más de 2 niveles %.4f %% · máximo %d' % (cas, i + 1, 100 * (n - h[0]) / n, 100 * sum(h[3:]) / n, max(k for k, v in enumerate(h) if v)), flush=True)
            print('   tocar: %s' % ('igual' if ta == tb else 'DISTINTO\n     antes %s\n     ahora %s' % (ta, tb)), '|', ta, flush=True)
