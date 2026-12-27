// 🎫 LO QUE LA PERSONA SIGUE ESCRIBIENDO EN SU TICKET (27/12/2026). ULAYA contesta el formulario desde el Worker (bot/tickets_ulaya.js);
// esto le pasa los mensajes de después, para que siga la charla sin abrir otro ticket. Sólo mira los hilos de 🎟️˚┊ticket-soporte de
// DRA. Quién es el dueño, si ya hay alguien del equipo y si le toca contestar lo decide el Worker: acá no se contesta nada.
// ⏱️ Junta lo que escribe en `JUNTA_MS`: «hola» / «tengo un problema» / «con mi tarjeta» son una sola pregunta.
export const GUILD = '841017460341604382', CANAL = '1498326838576156904';
export const JUNTA_MS = 7000, MAX = 1000;

export class TicketsHilo {
  constructor({ vigia, clave, anotar = () => {}, junta = JUNTA_MS, pedir = fetch }) {
    Object.assign(this, { vigia, clave, anotar, junta, pedir });
    this.van = new Map();   // hilo:quien → { textos, reloj }
  }
  recibir(m) {
    try {
      if (!m || !m.author || m.author.bot || m.system || m.guildId !== GUILD) return;
      const c = m.channel;
      if (!c || String(c.parentId || '') !== CANAL) return;
      const texto = String(m.content || '').trim();
      if (!texto) return;   // una imagen sola: la ve el equipo
      const k = c.id + ':' + m.author.id, x = this.van.get(k) || { textos: [] };
      clearTimeout(x.reloj);
      x.textos.push(texto);
      x.reloj = setTimeout(() => { this.van.delete(k); this.mandar(c.id, m.author.id, x.textos.join('. ').slice(0, MAX)); }, this.junta);
      if (x.reloj.unref) x.reloj.unref();
      this.van.set(k, x);
    } catch (e) { /* un ticket no frena al grabador */ }
  }
  async mandar(hilo, quien, texto) {
    try {
      const r = await this.pedir(this.vigia + '/tickets', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lg-ciclo': this.clave },
        body: JSON.stringify({ accion: 'mensaje', hilo, quien, texto }), signal: AbortSignal.timeout(30000) });
      if (!r.ok) this.anotar('🎫 ticket: el Worker contestó ' + r.status);
    } catch (e) { this.anotar('🎫 ticket: no pude avisar (' + String((e && e.message) || e).slice(0, 80) + ')'); }
  }
}
