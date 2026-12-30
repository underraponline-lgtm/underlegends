// 🎓 Lo que no dibuja del examen de los probadores: leer las preguntas que se pegan y decir cómo le fue a cada quien.
// Los topes son los de `validar()` (bot/examen_probadores.js), que es quien manda: aquí se revisa antes, para decirlo por su nombre.
// 🔒 EL REPO ES PÚBLICO: ni aquí ni en la prueba va una pregunta de verdad.
const una = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const igual = (s) => una(s).toLowerCase();
//: «* la correcta», «- otra»: también con lo que pone el teclado solo (•, –, ✓) o copiado como lista
const BUENA = /^(?:\*|✓|✔️?|✅)\s*/u, OTRA = /^(?:[-–—•·]|[a-eA-E][).])\s*/;

/** Qué le falta a una pregunta, o '' si está lista */
export function queFalta(p) {
  const t = una(p.t), ops = p.ops.map(una);
  if (t.length < 8) return 'Escribe la pregunta.';
  if (t.length > 160) return 'La pregunta es muy larga: hasta 160 letras.';
  if (ops.filter(Boolean).length < 2) return 'Faltan respuestas: al menos dos.';
  if (ops.length > 5) return 'Son demasiadas respuestas: hasta cinco.';
  if (ops.some((x) => !x)) return 'Hay una respuesta vacía.';
  if (ops.some((x) => x.length > 90)) return 'Una respuesta es muy larga: hasta 90 letras.';
  if (new Set(ops.map(igual)).size !== ops.length) return 'Hay dos respuestas iguales.';
  if (!(p.b >= 0 && p.b < ops.length)) return 'Marca cuál es la correcta.';
  return '';
}

/** Lo pegado → `{xs, mal}`: las que están listas y, de las otras, cuál es y qué le falta. La pregunta en una línea y debajo sus respuestas */
export function leerPegado(texto) {
  const L = [];
  let u = null, corta = true;
  for (const cruda of String(texto || '').split(/\r?\n/)) {
    const l = una(cruda);
    if (!l) { corta = true; continue; }
    const b = BUENA.test(l), o = !b && OTRA.test(l);
    if ((b || o) && u) {
      if (b) u.buenas += 1;
      if (b && u.b < 0) u.b = u.ops.length;
      u.ops.push(una(l.replace(b ? BUENA : OTRA, '')));
    } else if (u && !corta && !u.ops.length) u.t += ' ' + l; // una pregunta partida en dos renglones
    else { u = { t: l.replace(/^\d{1,2}[.)]\s*/, ''), ops: [], b: -1, buenas: 0 }; L.push(u); }
    corta = false;
  }
  const xs = [], mal = [];
  L.forEach((p, i) => {
    const q = p.buenas > 1 ? 'Tiene dos marcadas como correctas.' : queFalta(p);
    if (q) mal.push({ i: i + 1, t: p.t, q }); else xs.push({ t: p.t, ops: p.ops, b: p.b });
  });
  return { xs, mal };
}

/** Las que había más las pegadas: la que tiene el mismo texto se reemplaza (y conserva su cuenta de fallos) en vez de repetirse */
export function sumar(antes, nuevas) {
  const out = antes.map((p) => ({ ...p }));
  let cambian = 0, entran = 0;
  for (const x of nuevas) {
    const k = out.findIndex((p) => igual(p.t) === igual(x.t));
    if (k < 0) { out.push(x); entran += 1; } else { out[k] = { ...x, id: out[k].id }; cambian += 1; }
  }
  return { xs: out, cambian, entran };
}

/** Sólo lo que guarda el servidor */
export const limpias = (xs) => xs.map((p) => ({ ...(p.id ? { id: p.id } : {}), t: una(p.t), ops: p.ops.map(una), b: p.b }));

/** Cómo va alguien que terminó sus tareas: `[qué dice, si falta darle el Pase a mano]` */
export function comoTermino(p, ex, pub) {
  const x = p.ex, n = x ? x.bien + ' de ' + x.n : '';
  // 📣 entró por la abierta a todos, con tope, y pasó cuando ya se habían repartido: no se le debe nada
  if (x && x.paso && !p.premio && p.g === 4 && pub && pub.premios && pub.dados >= pub.premios) return ['Pasó con ' + n + ', ya sin Pases por dar', false];
  if (x && x.paso) return p.premio ? ['Pasó el examen con ' + n + '. Ya tiene su Premium', false] : ['Pasó el examen con ' + n + ', pero no le llegó el Premium', true];
  if (p.premio) return ['Terminó. Ya tiene el Pase', false];
  if (!ex.si) return ['Terminó. Le toca el Pase', true];
  if (!x) return ['Terminó. Le falta el examen', false];
  return x.intento < ex.de ? ['Sacó ' + n + ' y le queda ' + (ex.de - x.intento === 1 ? 'un intento' : ex.de - x.intento + ' intentos'), false] : [(['baul', 'nido', 'drop'].some((k) => ex[k] && x.bien >= ex[k]) ? 'Ganó otro premio con ' : 'No pasó el examen: ') + n, false];
}
