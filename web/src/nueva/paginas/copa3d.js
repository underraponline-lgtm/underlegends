// La copa de la vitrina, en 3D (del dibujo final, `vtMo()` de cuenta.html). Se gira con el dedo, el mouse o las flechas; trae el logo
// del servidor al frente y una placa con el nombre y el evento. Más gente, más grande: 1, 2 y 3 (`grande()`). Quieta no gasta nada:
// sólo dibuja mientras algo se mueve. three.js ya tiene que estar (`tres()`).
//   const c = copa3D(caja, { alSoltarse });  c.pon({ t, m, nombre, linea, logo, sigla });  c.gira(-1);  c.mide();  c.fin();

/** `caja`: el elemento donde vive; `quieto`: quien pidió menos movimiento */
export function copa3D(caja, { quieto = false, alPerderse } = {}) {
  const T = window.THREE, R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.92;
  const S = new T.Scene(), C = new T.PerspectiveCamera(30, 1, 0.1, 50);
  C.position.set(0, 0.55, 9.4); C.lookAt(0, 0.02, 0);
  // lo que se refleja en el metal: luces de escenario blancas, rosadas y verdes en un cuarto oscuro
  {
    const E = new T.Scene(); E.background = new T.Color(0x08080c);
    const luz = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); E.add(m); };
    luz('#fff', 7, -5, 3, 4, 0.9, 7); luz('#fff', 4, 5, 2, 5, 0.45, 6); luz('#fff', 2.6, 0, 7, 1, 5, 1.4); luz('#e41373', 3, 7, 0, -2, 2.4, 6); luz('#29b298', 2.2, -7, -1, -2, 2.4, 6); luz('#fff', 0.32, 0, 0.5, 9, 7, 5); luz('#fff', 0.9, -2.6, 1, 7, 0.5, 6);
    const P = new T.PMREMGenerator(R); S.environment = P.fromScene(E, 0.03).texture; P.dispose();
  }
  const L = new T.DirectionalLight(0xffffff, 0.35); L.position.set(-3, 5, 6); S.add(L);
  const G = new T.Group(); S.add(G);
  const METAL = { o: new T.MeshStandardMaterial({ color: 0xffa010, metalness: 1, roughness: 0.17, side: 2 }), p: new T.MeshStandardMaterial({ color: 0xc3cad4, metalness: 1, roughness: 0.14, side: 2 }) };
  const NEGRO = new T.MeshStandardMaterial({ color: 0x050507, metalness: 0.1, roughness: 0.38, envMapIntensity: 0.7 });
  // el cuerpo, torneado; las asas, tubos
  const torno = (P) => new T.LatheGeometry(new T.CatmullRomCurve3(P.map(([x, y]) => new T.Vector3(x, y, 0))).getPoints(70).map((v) => new T.Vector2(Math.max(0, v.x), v.y)), 72);
  const asas = (x, y, r, k) => [1, -1].map((z) => new T.TubeGeometry(new T.CatmullRomCurve3([[x, y + 0.42], [x + 0.42 * k, y + 0.5], [x + 0.62 * k, y + 0.1], [x + 0.34 * k, y - 0.34], [x - 0.16, y - 0.52]].map(([a, b]) => new T.Vector3(a * z, b, 0))), 44, r, 12));
  const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const cabe = (x, s, w, z0, f) => { let z = z0; do { x.font = f.replace('#', z); z -= 2; } while (x.measureText(s).width > w && z > 12); };

  let cop = null, vr = 0.35, rv = 0, dr = false, px = 0, ve = 0, id = 0, t0 = 0, sal = 0, turno = 0, ch = false;
  const pinta = () => { G.rotation.y = vr; G.position.y = (1 - sal) * -0.35 + (ch ? 0.34 : 0); G.scale.setScalar(ch ? 0.88 : 1); R.render(S, C); };
  const paso = (t) => {
    id = 0;
    const d0 = R.domElement.closest('dialog');
    if (!R.domElement.isConnected || (d0 && !d0.open)) return;
    const d = Math.min(50, t - (t0 || t)) / 16.7; t0 = t;
    sal += (1 - sal) * 0.12 * d;
    if (!dr) { ve *= Math.pow(0.95, d); rv += ve * d; vr += (rv - vr) * 0.09 * d; }
    pinta();
    if (dr || Math.abs(ve) > 0.0004 || Math.abs(rv - vr) > 0.002 || sal < 0.995) id = requestAnimationFrame(paso); else t0 = 0;
  };
  const anda = () => { if (!id) { t0 = 0; id = requestAnimationFrame(paso); } };
  const tira = (o) => { o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.userData.x) { if (x.material.map) x.material.map.dispose(); x.material.dispose(); } }); };
  const vacia = () => { if (cop) { G.remove(cop); tira(cop); cop = null; } };

  const pon = (e) => {
    vacia();
    const g = new T.Group(), M = METAL[e.m] || METAL.o, n = e.t, mio = ++turno;
    const suma = (geo, mat, y = 0) => { const o = new T.Mesh(geo, mat); o.position.y = y; g.add(o); return o; };
    if (n === 1) {
      suma(torno([[0.16, -0.62], [0.13, -0.4], [0.2, -0.2], [0.62, 0.1], [0.82, 0.6], [0.86, 1.12], [0.9, 1.16], [0.84, 1.16], [0.78, 0.62], [0.56, 0.16], [0, 0.02]]), M);
      asas(0.72, 0.6, 0.055, 0.8).forEach((x) => suma(x, M));
    } else if (n === 2) {
      suma(torno([[0.46, -0.66], [0.3, -0.58], [0.14, -0.44], [0.22, -0.32], [0.13, -0.2], [0.3, -0.02], [0.78, 0.3], [0.94, 0.86], [0.98, 1.42], [1.03, 1.47], [0.96, 1.47], [0.88, 0.88], [0.7, 0.36], [0, 0.12]]), M);
      asas(0.86, 0.82, 0.07, 1).forEach((x) => suma(x, M));
    } else {
      suma(torno([[0.6, -0.72], [0.42, -0.62], [0.2, -0.5], [0.32, -0.36], [0.16, -0.24], [0.24, -0.12], [0.18, 0], [0.42, 0.14], [0.9, 0.46], [1.06, 1.02], [1.08, 1.62], [1.15, 1.69], [1.06, 1.69], [0.98, 1.02], [0.8, 0.52], [0, 0.26]]), M);
      asas(0.98, 0.98, 0.085, 1.15).forEach((x) => suma(x, M));
      const r = new T.Mesh(new T.TorusGeometry(1.075, 0.035, 12, 80), M); r.rotation.x = Math.PI / 2; r.position.y = 1.42; g.add(r);
    }
    // la medalla con el logo del servidor, al frente y atrás. Mientras baja (o si no baja), su sigla
    const y = [0, 0.62, 0.9, 1.02][n], z = [0, 0.86, 0.97, 1.1][n], rr = [0, 0.27, 0.33, 0.37][n];
    const sello = new T.MeshStandardMaterial({ map: tela(256, 256, (x, W, H) => { x.fillStyle = '#101014'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; cabe(x, e.sigla || 'UL', W * 0.74, 120, '900 #px Archivo, sans-serif'); x.fillText(e.sigla || 'UL', W / 2, H / 2 + 6); }), roughness: 0.5, metalness: 0.1 });
    if (e.logo) {
      new T.TextureLoader().load(e.logo, (t) => {
        if (mio !== turno) { t.dispose(); return; }
        t.encoding = T.sRGBEncoding; sello.map.dispose(); sello.map = t; sello.needsUpdate = true; pinta();
      }, undefined, () => { /* queda la sigla */ });
    }
    [1, -1].forEach((k) => {
      const d = new T.Mesh(new T.CircleGeometry(rr, 48), sello); d.userData.x = k > 0; d.position.set(0, y, z * k); if (k < 0) d.rotation.y = Math.PI; g.add(d);
      const a = new T.Mesh(new T.TorusGeometry(rr, 0.04, 12, 56), M); a.position.set(0, y, z * k - 0.01 * k); g.add(a);
      const c = new T.Mesh(new T.CylinderGeometry(rr, rr, 0.22, 40), M); c.rotation.x = Math.PI / 2; c.position.set(0, y, (z - 0.12) * k); g.add(c);
    });
    // la base, con la placa
    const w = [0, 0.86, 1.06, 1.24][n], P = n === 3 ? [[w, 0.3], [w * 0.82, 0.3]] : [[w, 0.42]];
    let yb = n === 3 ? -1.32 : -1.14;
    P.forEach(([r, h]) => { suma(new T.CylinderGeometry(r * 0.97, r, h, 72), NEGRO, yb + h / 2); const t = new T.Mesh(new T.TorusGeometry(r * 0.97, 0.022, 10, 80), M); t.rotation.x = Math.PI / 2; t.position.y = yb + h; g.add(t); yb += h; });
    const placa = tela(1024, 300, (x, W, H) => {
      const q = x.createLinearGradient(0, 0, W, H);
      (e.m === 'o' ? ['#8a5a0c', '#ffe08a', '#c88a1c', '#fff0b8', '#9a680f'] : ['#6d747d', '#f4f7fb', '#a9b1bb', '#ffffff', '#7d858f']).forEach((c, i) => q.addColorStop(i / 4, c));
      x.fillStyle = q; x.fillRect(0, 0, W, H); x.fillStyle = '#151008'; x.textAlign = 'center'; x.textBaseline = 'middle';
      cabe(x, e.nombre, W - 90, 130, '900 #px Archivo, sans-serif'); x.fillText(e.nombre, W / 2, H * 0.35);
      cabe(x, e.linea, W - 90, 64, '800 #px Archivo, sans-serif'); x.fillText(e.linea, W / 2, H * 0.76);
    });
    const r0 = w * 1.012, hh = n === 3 ? 0.24 : 0.32;
    const pa = new T.Mesh(new T.CylinderGeometry(r0 * 0.985, r0, hh, 48, 1, true, -0.62, 1.24), new T.MeshStandardMaterial({ map: placa, metalness: 0.35, roughness: 0.42 }));
    pa.userData.x = true; pa.position.y = n === 3 ? -1.17 : -0.93; g.add(pa);
    g.scale.setScalar([0, 1.05, 0.98, 0.92][n]); g.position.y = [0, -0.02, -0.12, -0.18][n];
    cop = g; G.add(g); vr = quieto ? 0.35 : -2.6; rv = 0.35; sal = quieto ? 1 : 0; anda();
  };
  const mide = () => {
    const w = caja.clientWidth, a = caja.clientHeight;
    if (!w || !a) return;
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.setSize(w, a, false);
    C.aspect = w / a; ch = window.innerWidth <= 740; C.fov = w / a < 1 ? 36 : 30; C.updateProjectionMatrix(); pinta();
  };
  const D = R.domElement;
  D.setAttribute('aria-hidden', 'true');
  D.onpointerdown = (e) => { dr = true; caja.classList.add('gi'); px = e.clientX; ve = 0; rv = vr; D.setPointerCapture(e.pointerId); anda(); };
  D.onpointermove = (e) => { if (!dr) return; const x = (e.clientX - px) * 0.011; px = e.clientX; ve = x; vr += x; rv = vr; anda(); };
  D.onpointerup = () => { dr = false; if (quieto) ve = 0; anda(); };
  D.onpointercancel = D.onpointerup;
  D.addEventListener('webglcontextlost', () => { if (alPerderse) alPerderse(); });
  window.addEventListener('resize', mide);
  caja.prepend(D); mide();
  return {
    pon, mide,
    gira: (k) => { rv += k * 0.5; anda(); },
    fin: () => { window.removeEventListener('resize', mide); if (id) cancelAnimationFrame(id); id = 0; vacia(); Object.values(METAL).concat(NEGRO).forEach((m) => m.dispose()); if (S.environment) S.environment.dispose(); R.dispose(); D.remove(); },
  };
}
