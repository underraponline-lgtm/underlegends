// 🧊 CUANDO UN ORGANIZADOR O UN SERVIDOR SE FRENA (26/12/2026). La regla, los topes y los mensajes viven en bot/frenado.py; acá, la
// lista que ve Pendientes, su memoria y el «Ya le escribí».
//
//   · EL CICLO pide la memoria (`{leer: true}`), la pone al día y manda `{t, xs, volv, mem}`. Sin haberla leído no manda nada.
//   · TODO VIVE EN UNA FILA de `estado` (`frenado`): `{t, xs, volv, mem, esc}`. Abrir el Dashboard lee esa sola fila.
//   · «YA LE ESCRIBÍ» se anota por el número del aviso (`esc: {i: {t, por}}`), así un silencio nuevo, que es otro aviso, vuelve a salir.
//   · 🔴 EL BOT NO LE ESCRIBE A NADIE: ni un DM ni una campana. Dlx copia el texto y lo manda si quiere.
//   · A la página no va la memoria (tiene la huella de cada persona) ni ningún Discord ID. Quien pide que lo olviden sale de
//     datos/publicadores_llaves.json (bot/bajas.py) y con eso de la lista, en la vuelta que sigue.
export const ESTADO = 'frenado';
const DIA = /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/, SIGLA = /^[A-Z0-9]{2,8}$/, CLAVE = /^(p[0-9a-f]{16}|s[A-Z0-9]{2,8})$/;
const ent = (x, max) => (Number.isInteger(x) && x >= 0 && x <= max ? x : 0);
// sin nada que parezca un ID (15 cifras o más), ni menciones ni links
const texto = (s, n) => String(s || '').replace(/[`<>@]/g, '').replace(/[0-9]{15,}/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const siglas = (xs) => (Array.isArray(xs) ? xs : []).map(String).filter((s) => SIGLA.test(s)).slice(0, 6);

/** Lo que llega del ciclo, revisado; `null` si está mal. Pura. */
export function limpio(d) {
  if (!d || typeof d !== 'object' || !DIA.test(String(d.t || '')) || ![d.xs, d.volv, d.mem].every(Array.isArray)) return null;
  const mem = d.mem.filter((x) => x && Number.isInteger(x.i) && x.i > 0 && CLAVE.test(String(x.k)) && DIA.test(String(x.ult)) && DIA.test(String(x.a)))
    .slice(-120).map((x) => ({ i: x.i, k: x.k, ult: x.ult, a: x.a, v: DIA.test(String(x.v)) ? x.v : '', m: ent(x.m, 1e6) }));
  const hay = new Set(mem.map((x) => x.i));
  if (mem.length !== d.mem.length || hay.size !== mem.length) return null;   // una memoria a medias avisaría dos veces
  const xs = d.xs.filter((x) => x && hay.has(x.i) && (x.t === 'p' || x.t === 's') && SIGLA.test(String(x.sv)) && DIA.test(String(x.ult)) && DIA.test(String(x.a)))
    .slice(0, 40).map((x) => ({ i: x.i, t: x.t, n: texto(x.n, 60), u: texto(x.u, 40), sv: x.sv, otros: siglas(x.otros), paro: siglas(x.paro),
      en_sv: ent(x.en_sv, 9999), de_sv: ent(x.de_sv, 9999), peso: ent(x.peso, 9999), ritmo: ent(x.ritmo, 999), lleva: ent(x.lleva, 999),
      ult: x.ult, a: x.a, msg: texto(x.msg, 400) }));
  const volv = d.volv.filter((x) => x && hay.has(x.i) && DIA.test(String(x.a)) && DIA.test(String(x.v)))
    .slice(-40).map((x) => ({ i: x.i, n: texto(x.n, 60), sv: SIGLA.test(String(x.sv)) ? x.sv : '', a: x.a, v: x.v }));
  return { t: d.t, xs, volv, mem };
}

/** `/avisos/frenado-ciclo`: la memoria (`{leer: true}`) o la lista nueva. Lo escrito se conserva. */
export function ciclo(o, d) {
  const F = o.leer(ESTADO) || {};
  if (d && d.leer === true) return { mem: F.mem || [] };
  const x = limpio(d);
  if (!x) return { error: 'datos' };
  const hay = new Set(x.mem.map((y) => String(y.i)));
  o.guardar(ESTADO, Object.assign(x, { esc: Object.fromEntries(Object.entries(F.esc || {}).filter(([i]) => hay.has(i))) }));
  return { ok: true, n: x.xs.length };
}

const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);

/** Lo que ve el Dashboard: `{t, xs, esc, num}`, o `null` si el ciclo todavía no mandó nada.
 *  `xs`: lo que espera. `esc`: los últimos a los que se les escribió. `num`: de los avisos ya resueltos, cuántos volvieron
 *  escribiéndoles y cuántos solos, para saber si sirve. */
export function panel(o) {
  const F = o.leer(ESTADO);
  if (!F || !F.t) return null;
  const esc = F.esc || {}, volvio = new Map((F.volv || []).map((x) => [x.i, x]));
  const num = { escritos: 0, volvieron: 0, sin: 0, solos: 0 };
  const diaDe = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
  for (const m of F.mem || []) {
    const e = esc[m.i], v = volvio.get(m.i);
    if (m.v && !v) continue;                              // ya había vuelto cuando se avisó (su llave se cargó tarde)
    // si volvió antes de que le escribieran, volvió solo
    if (e && !(m.v && m.v < diaDe(e.t))) { num.escritos += 1; if (m.v) num.volvieron += 1; } else { num.sin += 1; if (m.v) num.solos += 1; }
  }
  const nombre = new Map([...(F.xs || []), ...(F.volv || [])].map((x) => [String(x.i), { n: x.n, sv: x.sv }]));
  return { t: F.t, xs: (F.xs || []).filter((x) => !esc[x.i]), num,
    volv: (F.volv || []).slice().sort((a, b) => (a.v < b.v ? 1 : -1)).slice(0, 6).map((x) => ({ n: x.n, sv: x.sv, v: x.v, dias: dias(x.a, x.v), esc: !!esc[x.i] })),
    esc: Object.entries(esc).filter(([i]) => nombre.has(i) && !volvio.has(Number(i))).sort((a, b) => b[1].t - a[1].t).slice(0, 6)
      .map(([i, e]) => Object.assign({ i: Number(i), t: e.t, por: e.por }, nombre.get(i))) };
}

/** «Ya le escribí» (`{i}`), o deshacerlo (`{i, no: true}`). `por`: el nombre de quien lo tocó. */
export function escribi(o, d, por, ahora) {
  const F = o.leer(ESTADO) || {}, i = Number(d && d.i);
  if (!Number.isInteger(i) || !(F.mem || []).some((x) => x.i === i)) return { error: 'no_esta' };
  F.esc = Object.assign({}, F.esc);
  if (d.no === true) delete F.esc[i];
  else if (!F.esc[i]) F.esc[i] = { t: ahora, por: texto(por, 40) };
  o.guardar(ESTADO, F);
  return { ok: true, frenado: panel(o) };
}
