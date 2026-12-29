// 🎛️ LO QUE DLX MANDA DESDE EL DASHBOARD (28/12/2026): callar todo, qué servidores no se graban, y «Grabar ahora» o «Parar».
// Una vez por minuto cuenta qué se graba y pregunta (`/avisos/mando-ciclo`, bot/mando.js del Worker). Sin respuesta sigue con lo último;
// si nunca contestó, todo como siempre. Con `MANDO=0` no pregunta.
const MIN = 60000;
//: después de «Parar» no vuelve a entrar sola al mismo servidor: si no, a los 60 segundos entraba otra vez por la misma llave
export const PARADO_MS = 4 * 60 * MIN;
const ESCRIBE = /\/channels\/(\d+)\/(messages|threads)(\?|$)/, ABRE_DM = /\/users\/@me\/channels(\?|$)/;

export class Mando {
  constructor({ url, clave, cada = MIN, fetch: f = globalThis.fetch, anotar = () => {} }) {
    Object.assign(this, { url, clave, cada, f, anotar });
    this.d = { callado: false, no: [], ya: null };
    this.t = 0;
    this.visto = null;          // el último «Grabar ahora» o «Parar» ya cumplido
    this.parados = new Map();   // guild -> hasta cuándo no se entra
  }

  /** `xs`: lo que se graba ahora, `[[guild, desde]]`. Nunca lanza */
  async mira(xs, ahora = Date.now()) {
    if (ahora - this.t < this.cada) return;
    this.t = ahora;
    try {
      const r = await this.f(this.url, { method: 'POST', headers: { 'x-lg-ciclo': this.clave, 'content-type': 'application/json' }, body: JSON.stringify({ xs }), signal: AbortSignal.timeout(10000) });
      const j = r.ok ? await r.json() : null;
      if (j && j.ok) this.d = { callado: j.callado === true, no: Array.isArray(j.no_g) ? j.no_g.map(String) : [], ya: j.ya && j.ya.g ? j.ya : null };
    } catch (e) { /* con lo último */ }
  }

  /** El guild al que Dlx mandó entrar y todavía no se entró, o '' */
  entrar() { const y = this.d.ya; return y && !y.parar && y.t !== this.visto ? String(y.g) : ''; }
  entro() { if (this.d.ya) { this.visto = this.d.ya.t; this.parados.delete(String(this.d.ya.g)); } }
  /** ¿Dlx mandó parar en este servidor? Una sola vez por pedido */
  para(gid, ahora = Date.now()) {
    const y = this.d.ya;
    if (!y || !y.parar || y.t === this.visto || String(y.g) !== String(gid)) return false;
    this.visto = y.t;
    this.parados.set(String(gid), ahora + PARADO_MS);
    return true;
  }
  /** ¿Se puede entrar sola a este servidor? */
  deja(gid, ahora = Date.now()) {
    const h = this.parados.get(String(gid));
    if (h && h <= ahora) this.parados.delete(String(gid));
    return !this.d.no.includes(String(gid)) && !(h > ahora);
  }

  /** 🤐 Con todo callado, lo que escribiría en un canal de un servidor no sale. `real`: el `makeRequest` de discord.js */
  atajar(real, propios = []) {
    const ok = new Set(propios.map(String));
    return async (url, init) => {
      const u = String(url), m = String((init && init.method) || 'GET').toUpperCase() === 'POST' ? ESCRIBE.exec(u) : null;
      if (this.d.callado && m && !ok.has(m[1])) return new Response('{"message":"callado","code":0}', { status: 403, headers: { 'content-type': 'application/json' } });
      const r = await real(url, init);
      if (ABRE_DM.test(u) && r && r.ok && typeof r.clone === 'function') { try { const j = await r.clone().json(); if (j && j.id) ok.add(String(j.id)); } catch (e) { /* sin saberlo, se calla */ } }
      return r;
    };
  }
}
