// 👥 LAS CREWS QUE ARMA LA GENTE (Dlx, 19/10/2026: «el sistema de crews, crear crews e invitar gente a ser parte de tu
// crew. En la página principalmente, pero también en el bot», mirando cómo lo hace Nekotina —que NO invita: `!capply` y
// los oficiales aceptan—). Lo que contestó, con un toque:
//   · CREAR: verificado (Miembro de DRA) y pagando 2.500 Puntos de Tienda (el precio, en el Dashboard: `crew_precio`)
//   · 20 POR CREW como máximo
//   · CÓMO SE ENTRA lo elige el líder: abierta, con pedido o sólo por invitación
//   · EL RANKING DE CREWS: el modo lo elige Dlx en el Dashboard (`crews_ranking`: todos, los N mejores o los
//     representantes) y los representantes los elige el líder (o un colíder)
//   · JERARQUÍA: Líder · Colíder · Veterano · Miembro. Colíder: invita, acepta pedidos, saca a Veteranos y Miembros,
//     elige representantes. Veterano: invita. Miembro: nada. Sólo el Líder borra la crew o pasa el liderazgo
//   · LAS 34 CREWS DE HOY siguen con su gente (`sembrar()`, la primera vez): Dlx elige su líder; hasta entonces, el
//     primero de la lista
//   · 7 DÍAS entre salir de una crew y entrar a otra (cada cambio redibuja las cartas de toda la crew)
//   · «que cada crew tenga sus eventos exclusivos, beneficios, etc.»: para después, conversado aparte
// Y el mismo día, un rato después: «haz q las siglas sean obligatorias» y «cuando se cree una crew, tenga un periodo de
// 1 semana para invitar a 2 personas como mínimo. O por lo contrario la crew se eliminará en 1 semana, que esto sea
// notable por el líder»:
//   · LA SIGLA es obligatoria al crear (y al cambiar el nombre). Las 34 de la Liga, que nacieron sin, la ponen la
//     próxima vez que su líder toque el nombre
//   · LA PRIMERA SEMANA: una crew nueva tiene 7 días (`PRUEBA_MS`) para sumar 2 personas además del líder
//     (`PRUEBA_SUMAR`). Cuentan las que ENTRAN, no las invitaciones: invitar a dos que nunca contestan dejaría una crew
//     de uno. Llega a tres y queda para siempre (`vence = 0`); no llega y se borra sola (`crewVencer()`), su gente
//     queda libre sin esperar y los Puntos de crearla no vuelven. Al líder (y a los colíderes) le llega a la campana al
//     crearla, a los 2 días del final, el último día, cuando queda y cuando se borra; y la página se lo muestra
//     arriba de todo. Las 34 de la Liga no la tienen: no las creó nadie
//     🗑️ SE FUE EL 15/11/2026 (Dlx: «quita eso de que la crew se elimina si no encuentra a nadie o a su segundo y
//     tercero»): una crew nueva ya no vence. Lo que se busca ahora es lo contrario, AYUDAR al Líder a sumar gente —los
//     consejos y los sugeridos para invitar de la página (crewpanel.jsx)—. `vence` y `vence_aviso` quedan en la tabla
//     por compatibilidad, siempre en 0: `crewVencer()` pone en 0 las que todavía tenían plazo (dos ese día)
// Y un rato más tarde: «que cuando se cree la crew se necesite un logo *que pase por el auto filtro que tenemos* y una
// descripción»:
//   · EL LOGO pasa por el filtro de los fondos (`filtrarImagen()` de avisos.js, en `crewConImagen()`): limpio se ve ya;
//     con algo que no va, no entra y la crew no se crea; dudoso, la crew se crea y el logo espera en el Dashboard (lo
//     revisan los que revisan los fondos). El líder lo cambia cuando quiera, con el mismo filtro
//   · LA DESCRIPCIÓN: de 10 a 160 caracteres, sin menciones ni links (`descCrew()`)
// Y esa tarde, armando la suya: «que a pesar de que estés en una crew, que puedas configurar en tu cuenta que puedas
// recibir invitaciones a unirte a otras crews estando en una crew… por default dejalo que sí»:
//   · A QUIEN YA ESTÁ EN UNA CREW SE LO PUEDE INVITAR, salvo que haya apagado «recibir invitaciones» (`crew_prefs`; sin
//     fila, sí). Si acepta, SE CAMBIA: sale de la suya y entra a la nueva, en un paso. Cuenta como salir: los 7 días
//     corren desde ahí, así que no se salta de crew en crew. Un Líder primero pasa el liderazgo, como para irse
// Y para la página de crews (*«que requisitos hay… mira como hacen los diferentes juegos para unirse a clubs»*): como
// los trofeos mínimos de un clan, el Líder pide una LETRA MÍNIMA y/o un MÍNIMO DE EVENTOS en la temporada (`req`). Se
// miran al pedir entrar o al unirse a una abierta —con la letra y los eventos que el ciclo deja en `persona`
// (`subir_datos.py`, los mismos de los roles vinculados)—, no al aceptar una invitación: ahí ya eligió el Líder
//
// 🔑 DE QUIÉN ES CADA COSA: un miembro es un PERFIL (`k`, la clave de la página: `oasis`, `volk-co`), no una cuenta de
// Discord. Quien actúa lo dice el Worker —`quien` (su Discord ID) y `de` (su perfil, de `d:<id>`: sólo verificados)—,
// nunca la página. Las 34 de hoy traen gente sin cuenta: entran por su clave, y su `quien` se anota cuando actúan.
// ⚠️ Todo vive en el objeto (SQLite) y NUNCA en KV por acción: KV tiene 1.000 escrituras por día para toda la cuenta.
// El ciclo baja `/avisos/crews` (público, sin IDs de Discord) y arma `datos/crews.json`, que siguen leyendo las cartas,
// la página y los MES AWARDS (`bot/crews_vivas.py`).

import * as EP from './escudo_piezas.js';
import { bloqueo } from './gustos.js';
import * as CC from './crew_carta.js';

export const CREW_MAX = 20;
export const ROLES = ['lider', 'colider', 'veterano', 'miembro'];
export const ROL_NOMBRE = { lider: 'Líder', colider: 'Colíder', veterano: 'Veterano', miembro: 'Miembro' };
export const ENTRADAS = ['abierta', 'pedido', 'invitacion'];
export const PRECIO_CREW = 2500;
/** 💸 cambiar el nombre (o la sigla) y el logo cuesta (Dlx, 19/10/2026: «cambiar el logo o el nombre de la crew cuesta
 *  plata; se puede cambiar la descripción y requisitos siempre»). Lo de siempre; el Dashboard lo cambia */
export const PRECIO_NOMBRE = 1000;
export const PRECIO_LOGO = 1000;
export const RANKING_MODOS = ['todos', 'mejores', 'reps'];
export const RANKING_N = 5;
const DIA = 86400000;
export const ESPERA_MS = 7 * DIA;
// una invitación o un pedido vencen a la semana: sin esto, una invitación de hace un mes te mete en una crew que cambió
export const VENCE_MS = 7 * DIA;
// cuántas invitaciones manda una persona por día (los raids de invitaciones de los clanes: el research)
export const INV_DIA = 15;
// cambiar el nombre: una vez cada 30 días, para que una crew no esconda su historia
export const NOMBRE_MS = 30 * DIA;
// el logo: la página lo manda de 512×512 en webp; esto es lo más que se acepta
export const LOGO_TOPE = 300 * 1024;
// dónde viven los logos en R2. Con prefijo propio: la carpeta de una carta es el nombre de la persona
export const LOGO_CARPETA = 'logos-crews/';
/** 🛡️ EL ESCUDO ARMADO (Dlx, 29/10/2026, al remake de las crews: «Me gusta todo»): en vez de subir una imagen, el Líder
 *  arma el escudo con un catálogo fijo —forma, símbolo y dos colores— y eso ES el logo: `esc:forma.simbolo.aaaaaa.bbbbbb`.
 *  Como sale de piezas que la Liga dibujó, no pasa por el filtro de la IA ni por R2. Sólo 3 de las 29 crews tenían logo:
 *  subir uno era uno de los cuatro frenos para fundar. Los catálogos viven en
 *  bot/escudo_piezas.js: si se agrega una pieza, sólo ahí. */
export const ESC_FORMAS = Object.keys(EP.FORMAS);
export const ESC_SIMBOLOS = Object.keys(EP.SIMBOLOS);
export const ESC_COLORES = EP.COLORES;
/** 🛡️ MÁS PIEZAS (Dlx, 16/11/2026: «da más variaciones para personalizados»): la división del campo con un tercer color, el
 *  borde, y la SIGLA como símbolo. La sigla va adentro del código para que cualquier lugar que dibuje el escudo la tenga sin
 *  preguntar por la crew; la pone el objeto (`conSigla()`), nunca la página. Y desde el 26/12/2026, los extras (textura,
 *  segundo símbolo, tamaño, giro, color libre y adornos): todo el catálogo y el código están en bot/escudo_piezas.js. */
export const ESC_DIVISIONES = Object.keys(EP.DIVISIONES);
export const ESC_BORDES = EP.BORDES;
export const escudoOk = EP.piezasOk;
/** El escudo con la sigla de la crew adentro, si la muestra; si no, tal cual. Lo usan crear, cambiar el logo y cambiar la
 *  sigla: así el escudo nunca dice una sigla vieja. */
export const conSigla = EP.ponerSigla;
// el orden de las letras, para comparar «B o más». ⚠️ SÓLO EL ORDEN: los umbrales viven en comun/rangos.py y la letra de
// cada uno la calcula el ciclo (está en `persona`); escribirlos acá sería el sexto lugar donde vive el rango
export const ORDEN_RG = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
/** 🪪 los días que tiene quien está en una crew sin verificarse, antes de salir (Dlx, 19/10/2026: «darles 7 días») */
export const PEND_MS = 7 * DIA;
/** 🔗 los links de invitación (Dlx, 19/10/2026: «links de invitación para unirse a crew únicos, o sea con ese link
 *  entrás sí o sí»): cuánto duran, cuántos puede tener abiertos una crew, y los topes de usos que se eligen (0 = hasta
 *  que se llene) */
export const LINK_MS = 7 * DIA;
export const LINKS_MAX = 5;
export const LINK_USOS = [1, 5, 10, 0];
/** y el seguro: si el ciclo dice que más de esta parte de todos no está verificada, algo anda mal de su lado */
export const PEND_TOPE = 0.6;
export const REQ_EV_MAX = 100;

/**
 * 🎁 EL REMAKE DE LAS CREWS, TANDAS 2 Y 3 (29/10/2026, Dlx a la maqueta v2: «Me gusta todo», «Dale con todo»; y el 10/11,
 * «All of them»). Lo que dice la maqueta (artifact privado LAZACr5kf2zzAHotip4h6x, informe reports/«Crews que
 * enganchan».md), pieza por pieza:
 *   · EL COFRE DE LA SEMANA: «una sola meta compartida: con la mitad de la crew jugando, paga a todos los que jugaron»,
 *     «+500 PdT para cada uno · +1.000 para el que más sumó», y se abre el lunes. Lo cierra el ciclo con los tiers
 *     (`bot/crews_tiers.py`), que es quien sabe quién jugó, y acá queda el premio de cada uno para RECLAMARLO en la página
 *     (`crew_premios`): muchos de la crew nunca entraron a la página y su Discord ID no se sabe, así que no hay a quién
 *     acreditarle sin que lo pida. Por % y no por total, para no premiar el tamaño.
 *   · LA MISIÓN DE DÚO: «cada lunes, con alguien de tu crew un poco por encima tuyo», «Tú y X: 2 eventos cada uno · +250
 *     PdT a los dos». El dúo lo arma el ciclo y el premio llega igual que el del cofre.
 *   · EMPUJAR: «al que falta, un empujón: le llega como aviso de la página (uno por día)», nunca por DM.
 *   · RESPETO 👊: «uno por semana, para quien se lo ganó en tu crew», y «la bienvenida del Líder siembra el primero».
 *   · EL TREN DE LA CREW: varios de la crew en el mismo evento (el Hype Train de Twitch). Lo cuenta el ciclo y se ve en
 *     la página; ⚠️ NO TOCA NINGÚN NÚMERO (ver `TREN_N` en bot/crews_tiers.py).
 * ⚠️ Los montos viven ACÁ y no en el ciclo: el objeto es quien paga, y del ciclo sólo cree QUIÉN.
 */
export const COFRE_PDT = 500;
export const COFRE_TOP_PDT = 1000;
export const DUO_PDT = 250;
/** cuántos empujones puede dar alguien por día (a gente distinta: a la misma, uno por semana) */
export const EMPUJAR_DIA = 3;
/** cuánto tiempo hay para reclamar un premio de la crew */
export const PREMIO_MS = 28 * DIA;
export const PREMIO_TIPOS = ['cofre', 'duo'];

/**
 * 📅 La semana de las crews: el lunes (`AAAA-MM-DD`) en que arrancó, a las 11 AM ET, como las divisiones y los tiers
 * (`multiplicadores.periodo()`). Para los topes de empujar y del respeto. Pura.
 */
export function semCrew(ahora = Date.now()) {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ahora))) p[x.type] = x.value;
  const t = Date.parse(p.year + '-' + p.month + '-' + p.day + 'T12:00:00Z');
  const dow = (new Date(t).getUTCDay() + 6) % 7;
  let lunes = t - dow * DIA;
  if (dow === 0 && Number(p.hour) < 11) lunes -= 7 * DIA;
  return new Date(lunes).toISOString().slice(0, 10);
}

/** Lo que vale un premio de la crew: lo decide el objeto, no quien lo manda. */
export function montoPremio(tipo, top) {
  if (tipo === 'cofre') return top === true ? COFRE_TOP_PDT : COFRE_PDT;
  if (tipo === 'duo') return DUO_PDT;
  return 0;
}

// ── lo puro: se prueba solo (`bot/crews_prueba.mjs`) ─────────────────────────────────────────────────────────────

/** La forma con que se comparan dos nombres: sin tildes, sin mayúsculas, sólo letras y números de cualquier alfabeto. */
export function normCrew(s) {
  return String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** Un nombre de crew válido, limpio, o `null`. 3 a 24 caracteres; letras, números, espacios y `.-_'`; sin markdown,
 *  sin @ (una mención en un mensaje del bot), sin espacios de más. Al menos dos letras o números de verdad. */
export function nombreCrew(s) {
  const t = String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || t.length > 24) return null;
  if (!/^[\p{L}\p{N} ._'-]+$/u.test(t)) return null;
  if (normCrew(t).length < 2) return null;
  return t;
}

/** La sigla: 2 a 4 letras o números, en mayúsculas; `null` si no vale. Vacía, `''` —o `null` si es `obligatoria`, como
 *  al crear desde el 19/10/2026: sólo las 34 de la Liga pueden seguir sin— */
export function siglaCrew(s, obligatoria = false) {
  if (s === undefined || s === null || String(s).trim() === '') return obligatoria ? null : '';
  const t = String(s).normalize('NFC').trim().toUpperCase();
  return /^[\p{L}\p{N}]{2,4}$/u.test(t) ? t : null;
}

/** La descripción: 10 a 160 caracteres en una línea, sin `<>`, sin menciones (@) y sin links —la descripción de una crew
 *  no es un aviso ni una invitación a otro servidor—. `null` si no vale. */
export function descCrew(s) {
  const t = String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (t.length < 10 || t.length > 160) return null;
  if (/[<>@]/.test(t) || /(https?:|www\.|discord\.gg|\.(com|gg|net|org|ly|io)\b)/i.test(t)) return null;
  return t;
}

/**
 * ¿Puede `rol` hacer `que` sobre alguien con rol `sobre`? El reparto de Dlx: el Colíder casi todo, el Veterano invita,
 * el Miembro nada; sólo el Líder borra la crew, pasa el liderazgo, cambia cómo se entra y el nombre.
 */
export function puede(rol, que, sobre = '') {
  if (rol === 'lider') {
    if (que === 'sacar' || que === 'rol') return sobre !== 'lider';
    return ['invitar', 'decidir', 'reps', 'entrada', 'nombre', 'carta', 'lider', 'borrar'].includes(que);
  }
  if (rol === 'colider') {
    if (que === 'sacar') return sobre === 'veterano' || sobre === 'miembro';
    // sube o baja entre Miembro y Veterano; nadie lo hace Colíder más que el Líder
    if (que === 'rol') return sobre === 'veterano' || sobre === 'miembro';
    return ['invitar', 'decidir', 'reps'].includes(que);
  }
  if (rol === 'veterano') return que === 'invitar';
  return false;
}

// la clave de un perfil: la misma regla que `claveValida()` de avisos.js
/** 🔗 un código de link: 10 letras y números, sin los que se confunden (0 O 1 I L) */
const LINK_LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const codLinkOk = (s) => typeof s === 'string' && /^[a-hjkmnp-z2-9]{10}$/.test(s);
const claveOk = (k) => typeof k === 'string' && k.length >= 1 && k.length <= 60 && /^[\p{L}\p{N}][\p{L}\p{N}-]*$/u.test(k);
/**
 * 🛠️ MODS (16/11/2026, Dlx: «nosotros como admins y yo como owner, que tengamos acceso a todo, incluso como owner de crew de
 * cualquiera»): lo que Owner y Admin pueden hacer en una crew AJENA, como si fueran su Líder. Quién es mod lo decide el
 * Worker (`mod_ok`, con los roles del objeto); acá sólo qué. Sin `salir` (no son miembros), y gratis: el nombre y el logo
 * los cobra la crew, no la moderación. Todo queda en `crew_log` con `mod:<clave>`
 */
//: 🌆 la portada de una crew (28/12/2026): una de nuestras escenas (`web/<nombre>.webp` en R2), o '' para no tener
export const PORTADAS = ['ia-mercado', 'ia-plaza', 'ia-lluvia', 'ia-estudio', 'ia-libreta', 'ia-luna'];
export const MOD_ACCIONES = ['invitar', 'desinvitar', 'decidir', 'sacar', 'rol', 'lider', 'reps', 'entrada', 'nombre', 'logo', 'desc', 'portada',
  'req', 'link_crear', 'link_borrar', 'carta_guardar', 'carta_enviar', 'carta_retirar', 'borrar'];
export const ACCIONES = ['crear', 'responder', 'pedir', 'cancelar_pedido', 'invitar', 'desinvitar', 'decidir', 'salir', 'sacar',
  'rol', 'lider', 'reps', 'entrada', 'nombre', 'borrar', 'logo', 'desc', 'portada', 'pref_inv', 'req', 'link_crear', 'link_borrar', 'link_unirse',
  // 🎁 las tandas 2 y 3 (ver `COFRE_PDT`): son de cada uno, no de quien manda, y por eso no van en `MOD_ACCIONES`
  'empujar', 'respeto', 'cobrar',
  // 🃏 la tarjeta de crew, del Líder (ver `crewCarta()`)
  'carta_guardar', 'carta_enviar', 'carta_retirar',
  // y cuál muestra cada uno en el lugar de su Temporada: la normal o la de su crew. Es de cada uno, por eso no va en `MOD_ACCIONES`
  'carta_usar'];

/**
 * La forma de un pedido de la página o del bot, antes de llegar al objeto: sólo los campos de cada acción y con su
 * tipo, o `{error}`. Las reglas (el rol, el lugar, la plata) las mira `crewAccion()`; esto frena lo que no es nada.
 * ⚠️ `quien` y `de` NO se copian: los pone el Worker.
 */
export function validarCrew(d) {
  if (!d || typeof d !== 'object') return { error: 'datos' };
  const accion = String(d.accion || '');
  if (!ACCIONES.includes(accion)) return { error: 'accion' };
  const out = { accion };
  const corto = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n;
  if (d.crew !== undefined) { if (!corto(d.crew, 40)) return { error: 'crew' }; out.crew = d.crew; }
  if (d.a !== undefined) { if (!claveOk(d.a)) return { error: 'a' }; out.a = d.a; }
  if (d.si !== undefined) { if (typeof d.si !== 'boolean') return { error: 'si' }; out.si = d.si; }
  if (d.rol !== undefined) { if (!ROLES.includes(d.rol)) return { error: 'rol' }; out.rol = d.rol; }
  if (d.entrada !== undefined) { if (!ENTRADAS.includes(d.entrada)) return { error: 'entrada' }; out.entrada = d.entrada; }
  if (d.nombre !== undefined) { if (!corto(d.nombre, 40)) return { error: 'nombre' }; out.nombre = d.nombre; }
  if (d.sigla !== undefined) { if (typeof d.sigla !== 'string' || d.sigla.length > 8) return { error: 'sigla' }; out.sigla = d.sigla; }
  if (d.pt !== undefined) { if (d.pt !== '' && !PORTADAS.includes(d.pt)) return { error: 'faltan datos' }; out.pt = d.pt; }
  if (d.desc !== undefined) { if (typeof d.desc !== 'string' || d.desc.length > 400) return { error: 'desc' }; out.desc = d.desc; }
  if (d.req !== undefined) { const r = reqValido(d.req); if (!r) return { error: 'req' }; out.req = r; }
  if (d.cod !== undefined) { if (!codLinkOk(d.cod)) return { error: 'cod' }; out.cod = d.cod; }
  if (d.max !== undefined) { if (!LINK_USOS.includes(d.max)) return { error: 'max' }; out.max = d.max; }
  // el logo, en base64; lo mira el objeto (el tipo por los bytes, el tope, los metadatos y el filtro). ⚠️ `logo_url` y
  // `logo_v` NO se copian: los pone el objeto después del filtro
  if (d.escudo !== undefined) { if (!escudoOk(d.escudo)) return { error: 'escudo' }; out.escudo = d.escudo; }
  // 🃏 la tarjeta sale limpia de `cartaValida()`: sólo piezas del catálogo, sin nada de más
  if (d.carta !== undefined) { const r = CC.cartaValida(d.carta); if (r.error) return r; out.carta = r.carta; }
  if (d.img !== undefined) {
    if (typeof d.img !== 'string' || d.img.length > Math.ceil(LOGO_TOPE * 4 / 3) + 8 || !/^[A-Za-z0-9+/=]+$/.test(d.img)) return { error: 'img' };
    out.img = d.img;
  }
  if (d.reps !== undefined) {
    if (!Array.isArray(d.reps) || d.reps.length > CREW_MAX || !d.reps.every(claveOk)) return { error: 'reps' };
    out.reps = d.reps;
  }
  return out;
}

/** Los requisitos de una crew: `{rg, ev}` limpios (`rg` una letra o `''`, `ev` 0 a 100), o `null` si no valen. Pura. */
export function reqValido(r) {
  if (!r || typeof r !== 'object') return null;
  const rg = r.rg ? String(r.rg).toUpperCase() : '';
  const ev = r.ev === undefined || r.ev === null || r.ev === '' ? 0 : Number(r.ev);
  if (rg && !ORDEN_RG.includes(rg)) return null;
  if (!Number.isInteger(ev) || ev < 0 || ev > REQ_EV_MAX) return null;
  return { rg, ev };
}

/** ¿Cumple `p` (`{rg, ev}` de `persona`) los requisitos `req`? Lo que le falta, en palabras, o `[]`. Pura. */
export function faltaReq(req, p) {
  const r = reqValido(req) || { rg: '', ev: 0 };
  const falta = [];
  if (r.rg && ORDEN_RG.indexOf(String((p && p.rg) || '')) < ORDEN_RG.indexOf(r.rg)) falta.push('letra ' + r.rg + ' o más');
  if (r.ev && (Number((p && p.ev) || 0) || 0) < r.ev) falta.push(r.ev + (r.ev === 1 ? ' evento' : ' eventos') + ' en la temporada');
  return falta;
}

/** El ajuste del Dashboard para el ranking: `{modo, n}` válido o `undefined`. */
export function rankingValido(v) {
  if (v === null) return null;
  if (!v || typeof v !== 'object' || !RANKING_MODOS.includes(v.modo)) return undefined;
  const n = v.n === undefined ? RANKING_N : Number(v.n);
  if (!Number.isInteger(n) || n < 1 || n > CREW_MAX) return undefined;
  return { modo: v.modo, n };
}

/** El precio del Dashboard: un entero de 0 a 50.000, o `undefined`. */
/**
 * 🏆 Los números de los tiers de las crews, del Dashboard (19/10/2026, Dlx: «Tiers en el Dashboard»): `{sube, baja,
 * juegan}` —seis, seis y siete— o `undefined` si no valen (`null`: los de siempre). `sube[t]`: los puntos de la semana
 * para subir DESDE el tier `t` (Leyenda no sube); `baja[t]`: con menos de esto baja el tier `t + 1` (Bronce no baja);
 * `juegan[t]`: cuántos de la crew tienen que haber jugado para ENTRAR al tier `t`. ⚠️ Las mismas reglas que
 * `reglas_validas()` de bot/crews_tiers.py, que es quien los usa: si se toca una, se toca la otra.
 */
export function tiersValidos(v) {
  if (v === null) return null;
  if (!v || typeof v !== 'object') return undefined;
  const ent = (xs, n, min, max) => (Array.isArray(xs) && xs.length === n && xs.every((x) => Number.isInteger(x) && x >= min && x <= max)
    ? xs.slice() : null);
  const sube = ent(v.sube, 6, 1, 10000000), baja = ent(v.baja, 6, 0, 10000000), juegan = ent(v.juegan, 7, 0, CREW_MAX);
  if (!sube || !baja || !juegan) return undefined;
  for (let i = 1; i < 6; i++) if (sube[i] <= sube[i - 1] || baja[i] < baja[i - 1]) return undefined;
  for (let i = 1; i < 7; i++) if (juegan[i] < juegan[i - 1]) return undefined;
  // quien recién sube al tier t + 1 no puede estar ya bajando: lo que pide quedarse no pasa lo que pidió subir
  for (let i = 0; i < 6; i++) if (baja[i] > sube[i]) return undefined;
  return { sube, baja, juegan };
}

export function precioValido(v) {
  if (v === null) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 50000 ? n : undefined;
}

/**
 * Los puntos de una crew según el modo: `pts` es `{clave: puntos}` de su gente. `todos` suma a todos; `mejores`, los
 * `n` que más tienen; `reps`, los representantes que eligió el líder —y si no eligió ninguno, como `mejores`—.
 * ⚠️ Esto mismo vive en Python (`crews_vivas.puntos()`), atado por la prueba de los dos lados.
 */
export function puntosCrew(pts, modo, n, reps) {
  const vals = Object.values(pts || {}).map((x) => Number(x) || 0);
  if (modo === 'todos') return vals.reduce((a, b) => a + b, 0);
  if (modo === 'reps' && Array.isArray(reps) && reps.length) {
    return reps.slice(0, n).reduce((a, k) => a + (Number((pts || {})[k]) || 0), 0);
  }
  return vals.sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0);
}

// ── el objeto: `o` es el Durable Object (su `sql`, `ajustes()`, `saldo()`, `aBandeja()`, `cuentaCambio()`) ─────────

export function crewTablas(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS crews (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, norm TEXT NOT NULL, ' +
    "sigla TEXT NOT NULL DEFAULT '', entrada TEXT NOT NULL DEFAULT 'pedido', reps TEXT NOT NULL DEFAULT '[]', " +
    "oficial INTEGER NOT NULL DEFAULT 0, creada INTEGER NOT NULL, por TEXT NOT NULL DEFAULT '', nombre_t INTEGER NOT NULL DEFAULT 0, " +
    't INTEGER NOT NULL)');
  sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS crews_norm ON crews (norm)');
  // la primera semana (19/10/2026): `vence` es cuándo se borra si no suma a su gente (0 = ya quedó, o es de la Liga) y
  // `vence_aviso`, qué recordatorio ya le llegó al líder (1 al crearla, 2 a dos días, 3 el último), para no repetirlo
  // cada hora. `ADD COLUMN` falla si ya está: es la migración de una sola vez
  try { sql.exec('ALTER TABLE crews ADD COLUMN vence INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  try { sql.exec('ALTER TABLE crews ADD COLUMN vence_aviso INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  // el logo (el que se ve y el que espera revisión, con cuándo se subió) y la descripción (19/10/2026)
  for (const col of ["logo TEXT NOT NULL DEFAULT ''", "logo_pend TEXT NOT NULL DEFAULT ''", 'logo_t INTEGER NOT NULL DEFAULT 0',
    "descr TEXT NOT NULL DEFAULT ''", 'logo_pend_t INTEGER NOT NULL DEFAULT 0']) {
    try { sql.exec('ALTER TABLE crews ADD COLUMN ' + col); } catch (e) { /* ya estaba */ }
  }
  // 🗑️ los logos de R2 que ya no usa nadie, hasta que algo que puede esperar los borre (`crewBasura()`): borrar una
  // crew es sincrónico —la semana que venció la borra `crewVencer()` en medio de una lectura— y R2 no
  sql.exec('CREATE TABLE IF NOT EXISTS crew_basura (url TEXT PRIMARY KEY, t INTEGER NOT NULL)');
  // 📨 si quien ya está en una crew recibe invitaciones de otras (sin fila: sí, Dlx: «por default dejalo que sí»)
  sql.exec('CREATE TABLE IF NOT EXISTS crew_prefs (k TEXT PRIMARY KEY, inv INTEGER NOT NULL DEFAULT 1)');
  // 🎯 los requisitos para entrar (`{rg, ev}`), los elige el Líder
  // 🖼️ la portada: una escena nuestra. Desierto de Atacama la tenía fija en la página: se siembra una sola vez, al crear la columna (si ya
  // existe, el ALTER falla y no la pisa), y desde ahí la cambia o la quita como cualquiera
  try {
    sql.exec("ALTER TABLE crews ADD COLUMN pt TEXT NOT NULL DEFAULT ''");
    sql.exec("UPDATE crews SET pt = 'ia-mercado' WHERE id = 'Desierto de Atacama'");
  } catch (e) { /* ya estaba */ }
  try { sql.exec("ALTER TABLE crews ADD COLUMN req TEXT NOT NULL DEFAULT '{}'"); } catch (e) { /* ya estaba */ }
  // 💸 lo que se pagó por el logo que espera revisión, y quién: si no se aprueba, vuelve (`devolverLogo()`)
  for (const col of ['logo_pago INTEGER NOT NULL DEFAULT 0', "logo_pago_q TEXT NOT NULL DEFAULT ''"]) {
    try { sql.exec('ALTER TABLE crews ADD COLUMN ' + col); } catch (e) { /* ya estaba */ }
  }
  // 🃏 la tarjeta de crew (26/12/2026): la aprobada, la que espera revisión (con cuándo se mandó), el borrador del Líder, lo
  // que se pidió arreglar y cuándo se aprobó la última. Y los méritos, que manda el ciclo: el tier de hoy, el mejor al que
  // llegó y sus semanas unidas (`bot/crews_tiers.py`)
  for (const col of ["carta TEXT NOT NULL DEFAULT ''", "carta_pend TEXT NOT NULL DEFAULT ''", 'carta_pend_t INTEGER NOT NULL DEFAULT 0',
    "carta_borr TEXT NOT NULL DEFAULT ''", "carta_motivo TEXT NOT NULL DEFAULT ''", 'carta_t INTEGER NOT NULL DEFAULT 0']) {
    try { sql.exec('ALTER TABLE crews ADD COLUMN ' + col); } catch (e) { /* ya estaba */ }
  }
  // 👥 y desde cuándo le falta gente (0: no le falta), y si ya se apagó por eso (`cartasPorGente()`)
  for (const col of ['carta_falta_t INTEGER NOT NULL DEFAULT 0', 'carta_apagada INTEGER NOT NULL DEFAULT 0']) {
    try { sql.exec('ALTER TABLE crews ADD COLUMN ' + col); } catch (e) { /* ya estaba */ }
  }
  sql.exec('CREATE TABLE IF NOT EXISTS crew_meritos (crew TEXT PRIMARY KEY, t INTEGER NOT NULL DEFAULT 0, tm INTEGER NOT NULL DEFAULT 0, ' +
    'u INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  sql.exec('CREATE TABLE IF NOT EXISTS crew_miembros (k TEXT PRIMARY KEY, crew TEXT NOT NULL, rol TEXT NOT NULL, ' +
    "quien TEXT NOT NULL DEFAULT '', desde INTEGER NOT NULL)");
  sql.exec('CREATE INDEX IF NOT EXISTS crew_miembros_crew ON crew_miembros (crew)');
  // ⚡ «¿en qué crew está esta persona?» recorría la tabla entera cada vez (04/11/2026)
  sql.exec('CREATE INDEX IF NOT EXISTS crew_miembros_quien ON crew_miembros (quien)');
  // 🪪 quien está sin verificarse (19/10/2026): `pend` es cuándo sale si no se verifica (0 = verificado) y `pend_av`,
  // si ya se lo mencionó en el chat de su servidor (una sola vez: ver `crewVerificar()`)
  for (const col of ['pend INTEGER NOT NULL DEFAULT 0', 'pend_av INTEGER NOT NULL DEFAULT 0']) {
    try { sql.exec('ALTER TABLE crew_miembros ADD COLUMN ' + col); } catch (e) { /* ya estaba */ }
  }
  // 🃏 `ed`: 1 si muestra la tarjeta de su crew en el lugar de su Temporada. Vive en su lugar en la crew a propósito: al salir
  // o cambiarse la fila se va, y vuelve a verse la normal sin que nadie tenga que limpiar nada
  try { sql.exec('ALTER TABLE crew_miembros ADD COLUMN ed INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  // 🖼️ la imagen de esa tarjeta (`<clave>/crew.webp` en R2, la sube bot/cartas_crew.py): de qué crew se sacó y con qué versión.
  // Al salir o cambiarse de crew no hace falta borrarla: vale sólo mientras coincidan (`crewImagenDe()`)
  sql.exec('CREATE TABLE IF NOT EXISTS crew_img (k TEXT PRIMARY KEY, crew TEXT NOT NULL, sello TEXT NOT NULL, t INTEGER NOT NULL) WITHOUT ROWID');
  // y de qué plazo ya se le avisó a quien manda en la crew (`crewVencer()`): uno por plazo, no uno por hora
  try { sql.exec('ALTER TABLE crews ADD COLUMN pend_aviso INTEGER NOT NULL DEFAULT 0'); } catch (e) { /* ya estaba */ }
  sql.exec('CREATE TABLE IF NOT EXISTS crew_inv (crew TEXT NOT NULL, k TEXT NOT NULL, de TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (crew, k))');
  sql.exec('CREATE TABLE IF NOT EXISTS crew_ped (crew TEXT NOT NULL, k TEXT NOT NULL, quien TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'PRIMARY KEY (crew, k))');
  sql.exec('CREATE TABLE IF NOT EXISTS crew_salidas (k TEXT PRIMARY KEY, t INTEGER NOT NULL)');
  // 🔗 los links de invitación: de qué crew, quién lo armó (su clave), hasta cuándo, cuántos entraron y el tope
  sql.exec('CREATE TABLE IF NOT EXISTS crew_links (cod TEXT PRIMARY KEY, crew TEXT NOT NULL, por TEXT NOT NULL, t INTEGER NOT NULL, ' +
    'vence INTEGER NOT NULL, usos INTEGER NOT NULL DEFAULT 0, max INTEGER NOT NULL DEFAULT 0)');
  sql.exec('CREATE TABLE IF NOT EXISTS crew_log (id INTEGER PRIMARY KEY AUTOINCREMENT, crew TEXT NOT NULL, t INTEGER NOT NULL, ' +
    "que TEXT NOT NULL, k TEXT NOT NULL DEFAULT '', por TEXT NOT NULL DEFAULT '')");
  // 🎁 LAS TANDAS 2 Y 3 (ver `COFRE_PDT`). Todo por semana (`semCrew()`) y con su índice: cada pedido lee las filas de UNA
  // crew o de UNA persona, contando con que el objeto llega en frío
  // 👊 el respeto: uno por semana de cada uno (`bien = 1` es la bienvenida del Líder al entrar, que no gasta el suyo)
  sql.exec('CREATE TABLE IF NOT EXISTS crew_respeto (sem TEXT NOT NULL, de TEXT NOT NULL, a TEXT NOT NULL, crew TEXT NOT NULL, ' +
    't INTEGER NOT NULL, bien INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (sem, de, a)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS crew_respeto_crew ON crew_respeto (crew, sem)');
  // 👉 los empujones: a la misma persona, uno por semana; y los topes del día salen de `t`
  sql.exec('CREATE TABLE IF NOT EXISTS crew_empuje (sem TEXT NOT NULL, de TEXT NOT NULL, a TEXT NOT NULL, crew TEXT NOT NULL, ' +
    't INTEGER NOT NULL, PRIMARY KEY (sem, de, a)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS crew_empuje_a ON crew_empuje (a, t)');
  sql.exec('CREATE INDEX IF NOT EXISTS crew_empuje_de ON crew_empuje (de, t)');
  // 🎁 los premios de la semana (el cofre y el dúo), hasta que cada uno los reclame: uno por persona, semana y tipo
  sql.exec('CREATE TABLE IF NOT EXISTS crew_premios (sem TEXT NOT NULL, k TEXT NOT NULL, tipo TEXT NOT NULL, crew TEXT NOT NULL, ' +
    "monto INTEGER NOT NULL, con TEXT NOT NULL DEFAULT '', t INTEGER NOT NULL, cobrado INTEGER NOT NULL DEFAULT 0, " +
    'PRIMARY KEY (sem, k, tipo)) WITHOUT ROWID');
  sql.exec('CREATE INDEX IF NOT EXISTS crew_premios_k ON crew_premios (k, cobrado)');
}

const fila = (o, q, ...a) => o.sql.exec(q, ...a).toArray()[0] || null;
const filas = (o, q, ...a) => o.sql.exec(q, ...a).toArray();
const crewDe = (o, id) => fila(o, 'SELECT * FROM crews WHERE id = ?', id);
const miembroDe = (o, k) => fila(o, 'SELECT * FROM crew_miembros WHERE k = ?', k);
const cuantos = (o, id) => fila(o, 'SELECT COUNT(*) AS n FROM crew_miembros WHERE crew = ?', id).n;
const anotar = (o, crew, que, k, por) => o.sql.exec('INSERT INTO crew_log (crew, t, que, k, por) VALUES (?, ?, ?, ?, ?)',
  crew, Date.now(), que, k || '', por || '');
const mal = (error, estado = 400, extra = {}) => Object.assign({ error, estado }, extra);

/** El precio y el ranking de hoy (el Dashboard, o lo de siempre). */
export function crewConfig(o) {
  const a = o.ajustes();
  const val = (v, def) => { const x = precioValido(v); return x === undefined || x === null ? def : x; };
  const r = rankingValido(a.crews_ranking);
  return { precio: val(a.crew_precio, PRECIO_CREW), precio_nombre: val(a.crew_precio_nombre, PRECIO_NOMBRE),
    precio_logo: val(a.crew_precio_logo, PRECIO_LOGO), ranking: r || { modo: 'todos', n: RANKING_N } };
}

/** 💸 ¿Le alcanza a `quien` para pagar `monto`? `{s}` (su saldo) o el error. Sin `inicial` (la billetera no se leyó)
 *  no se cobra nada: `todavia`. */
function alcanza(o, d, monto) {
  const ini = Number(d.inicial);
  if (!Number.isInteger(ini)) return mal('todavia', 503);
  const s = o.saldo(String(d.quien || ''), Number(d.desde) || 0, ini);
  return monto > s ? mal('saldo', 409, { saldo: s, precio: monto }) : { s };
}

/** ⏱️ `base`, o `base.2`, `base.3`… si en ese milisegundo ya había una fila con ese id: dos cobros son dos filas. */
function idLibre(o, base) {
  let id = base;
  for (let n = 2; fila(o, 'SELECT 1 AS x FROM tienda WHERE id = ?', id); n += 1) id = base + '.' + n;
  return id;
}

/** 💸 El cobro en la billetera (la tabla `tienda` del objeto, la misma que crear). Adentro de la transacción de quien llama. */
function cobrar(o, quien, monto, ref, ahora) {
  if (monto) o.sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)', idLibre(o, ref + ':' + quien + ':' + ahora), quien, -monto, ahora);
}

/** 💸 Lo que se pagó por un logo que nunca se vio (lo rechazó el Dashboard o el Líder subió otro antes), de vuelta. */
function devolverLogo(o, c, ahora) {
  if (!c || !c.logo_pago || !c.logo_pago_q) return;
  o.sql.exec('INSERT INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)',
    idLibre(o, 'crew-logo-dev:' + c.logo_pago_q + ':' + ahora), c.logo_pago_q, c.logo_pago, ahora);
  o.sql.exec("UPDATE crews SET logo_pago = 0, logo_pago_q = '' WHERE id = ?", c.id);
}

/** ¿Le falta esperar para entrar a otra crew? Los ms que faltan, o 0. */
function espera(o, k, ahora) {
  const s = fila(o, 'SELECT t FROM crew_salidas WHERE k = ?', k);
  return s ? Math.max(0, s.t + ESPERA_MS - ahora) : 0;
}

/** El Discord ID de un perfil, si alguna vez actuó en la página (para su campana); `''` si no se sabe. */
function idDe(o, k) {
  const m = fila(o, "SELECT quien FROM crew_miembros WHERE k = ? AND quien != ''", k);
  if (m) return m.quien;
  for (const q of ['SELECT quien FROM servidor WHERE de = ? ORDER BY t DESC LIMIT 1',
    'SELECT quien FROM sigue WHERE de = ? ORDER BY t DESC LIMIT 1']) {
    try { const f = fila(o, q, k); if (f && f.quien) return f.quien; } catch (e) { /* tabla sin esa columna */ }
  }
  return '';
}

/** Lo que el ciclo sabe de un perfil (tabla `persona`, `subir_datos.py`): su letra y sus eventos, para los requisitos. */
function personaDe(o, k) {
  try {
    const f = fila(o, 'SELECT v FROM persona WHERE k = ?', 'p:' + k);
    return f ? (JSON.parse(f.v) || {}) : {};
  } catch (e) { return {}; }
}
const reqDe = (c) => { try { return reqValido(JSON.parse((c && c.req) || '{}')) || { rg: '', ev: 0 }; } catch (e) { return { rg: '', ev: 0 }; } };

/** Cómo se llama un perfil, para los avisos: el nombre de su `/card` (tabla `persona`), o la clave. */
function nombreDe(o, k) {
  try {
    const f = fila(o, 'SELECT v FROM persona WHERE k = ?', 'p:' + k);
    const n = f ? (JSON.parse(f.v) || {}).n : '';
    if (n) return String(n).slice(0, 40);
  } catch (e) { /* sin nombre: la clave */ }
  return k;
}

/** A la campana de alguien (si se sabe su cuenta): una invitación, un pedido aceptado… */
function avisar(o, k, clave, titulo, cuerpo, url) {
  const q = idDe(o, k);
  if (q) o.aBandeja(q, clave, 'crew', titulo, cuerpo, url, '', Date.now());
}

/** Los que mandan en una crew (Líder y Colíderes), para avisarles de un pedido. */
const mandan = (o, id) => filas(o, "SELECT k FROM crew_miembros WHERE crew = ? AND rol IN ('lider','colider')", id).map((r) => r.k);

/** ¿Recibe invitaciones de otras crews quien ya está en una? Sin preferencia anotada, sí. */
function recibe(o, k) {
  const f = fila(o, 'SELECT inv FROM crew_prefs WHERE k = ?', k);
  return !f || !!f.inv;
}

/** Entra `k` a la crew `c` como Miembro, si hay lugar y no está en otra ni esperando. `cambio`: viene de otra crew por una
 *  invitación (`cambiarse()`), y la espera que acaba de empezar es por ESTE cambio: no lo frena. */
function entrar(o, c, k, quien, por, ahora, cambio = false) {
  if (miembroDe(o, k)) return mal('ya_en_crew', 409);
  const e = cambio ? 0 : espera(o, k, ahora);
  if (e) return mal('espera', 409, { faltan_ms: e });
  if (cuantos(o, c.id) >= CREW_MAX) return mal('llena', 409, { max: CREW_MAX });
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, ?, ?, ?, ?)', k, c.id, 'miembro', quien || '', ahora);
    o.sql.exec('DELETE FROM crew_inv WHERE k = ?', k);
    o.sql.exec('DELETE FROM crew_ped WHERE k = ?', k);
    o.sql.exec('UPDATE crews SET t = ? WHERE id = ?', ahora, c.id);
    anotar(o, c.id, 'entro', k, por);
    // 👊 «la bienvenida del Líder siembra el primero» (la maqueta del 29/10/2026): un respeto del Líder a quien entra, que
    // no le gasta el suyo de la semana (`bien = 1`). El reconocimiento sembrado para quien acaba de llegar es lo mejor
    // probado del informe (Gallus 2017: la retención de los novatos, del 35 % al 42 %)
    const lid = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND rol = 'lider' AND k != ?", c.id, k);
    if (lid) {
      o.sql.exec('INSERT OR IGNORE INTO crew_respeto (sem, de, a, crew, t, bien) VALUES (?, ?, ?, ?, ?, 1)', semCrew(ahora), lid.k, k, c.id, ahora);
    }
  });
  for (const m of mandan(o, c.id)) if (m !== k) avisar(o, m, 'crew-entro:' + c.id + ':' + k, nombreDe(o, k) + ' entró a ' + c.nombre, 'Ya es parte de la crew.', '#/crew/' + encodeURIComponent(c.id));
  return { ok: true, crew: c.id };
}

/**
 * ⏳ LO QUE VENCE CON EL TIEMPO: quien no se verificó en sus 7 días sale de la crew, y a quien manda le llega el aviso
 * dos días antes. La llama el vigía cada hora y, por las dudas, todo lo que lee o toca una crew.
 * (Hasta el 15/11/2026 también borraba la crew nueva que no sumaba 2 personas en su primera semana: ver la cabecera.)
 */
export function crewVencer(o, ahora = Date.now()) {
  let borradas = 0;
  // 🗑️ la primera semana ya no existe: las que todavía tenían plazo quedan para siempre (una sola vez hace algo)
  o.sql.exec('UPDATE crews SET vence = 0, vence_aviso = 0 WHERE vence > 0');
  // 🪪 quien no se verificó en sus 7 días sale (`crewVerificar()`); si era el último, la crew se borra, y si era el
  // Líder —sólo pasa si nadie de su crew estaba verificado—, manda el que sigue
  for (const m of filas(o, 'SELECT k, crew, rol FROM crew_miembros WHERE pend > 0 AND pend <= ?', ahora)) {
    const c = crewDe(o, m.crew);
    o.sql.exec('DELETE FROM crew_miembros WHERE k = ?', m.k);
    anotar(o, m.crew, 'salio_sin_verificar', m.k, 'liga');
    if (!c) continue;
    sacarDeReps(o, c, m.k);
    if (!cuantos(o, c.id)) {
      borrar(o, c, 'liga', ahora);
      borradas += 1;
      continue;
    }
    if (m.rol === 'lider') {
      const sig = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? ORDER BY pend > 0, CASE rol WHEN 'colider' THEN 0 " +
        "WHEN 'veterano' THEN 1 ELSE 2 END, desde, rowid LIMIT 1", c.id);
      if (sig) o.sql.exec("UPDATE crew_miembros SET rol = 'lider' WHERE k = ?", sig.k);
    }
    for (const x of mandan(o, c.id)) {
      avisar(o, x, 'crew-salio:' + c.id + ':' + m.k, nombreDe(o, m.k) + ' salió de ' + c.nombre,
        'No se verificó en DRA en sus ' + PEND_MS / DIA + ' días. Puede volver cuando se verifique.', '#/crew/' + encodeURIComponent(c.id));
    }
  }
  // 🪪 y a 2 días del plazo, a quien manda en la crew (Dlx, 19/10/2026, «me gusta todo»): a ellos sí les llega la campana
  // —la mayoría de los que faltan no tiene cuenta— y son los que más interés tienen en que se verifiquen. Una vez por
  // plazo (`pend_aviso`)
  for (const r of filas(o, 'SELECT crew, MIN(pend) AS hasta, COUNT(*) AS n FROM crew_miembros WHERE pend > 0 GROUP BY crew')) {
    const c = crewDe(o, r.crew);
    if (!c || r.hasta - ahora > 2 * DIA || r.hasta <= ahora || c.pend_aviso === r.hasta) continue;
    o.sql.exec('UPDATE crews SET pend_aviso = ? WHERE id = ?', r.hasta, c.id);
    const quienes = filas(o, 'SELECT k FROM crew_miembros WHERE crew = ? AND pend > 0 ORDER BY desde LIMIT 6', c.id).map((x) => nombreDe(o, x.k));
    const dia = new Intl.DateTimeFormat('es', { timeZone: 'America/New_York', weekday: 'long', day: 'numeric', month: 'numeric' }).format(new Date(r.hasta));
    const lideres = filas(o, "SELECT k FROM crew_miembros WHERE crew = ? AND rol IN ('lider','colider') AND pend = 0", c.id).map((x) => x.k);
    for (const x of lideres) {
      avisar(o, x, 'crew-pend:' + c.id, '⏳ ' + r.n + (r.n === 1 ? ' de ' + c.nombre + ' sale' : ' de ' + c.nombre + ' salen') + ' el ' + dia,
        'Todavía no se verificaron en DRA: ' + quienes.join(', ') + (r.n > quienes.length ? ' y más' : '') + '. Pásales el link para verificarse.',
        '#/crew/' + encodeURIComponent(c.id));
    }
  }
  cartasPorGente(o, ahora);
  return borradas;
}

/** Lo de un perfil: su crew con todo (y lo que ve quien manda), sus invitaciones, si espera y cuánto cuesta crear. */
export function crewMia(o, d) {
  const ahora = Date.now();
  const k = String(d.de || '');
  const cfg = crewConfig(o);
  const out = { ok: true, de: k, precio: cfg.precio, precio_nombre: cfg.precio_nombre, precio_logo: cfg.precio_logo, max: CREW_MAX, espera_ms: k ? espera(o, k, ahora) : 0, crew: null, inv: [], ped: [] };
  const modo = typeof d.mod_ok === 'string' ? d.mod_ok : '';
  if (!k && !modo) return out;
  crewVencer(o, ahora);
  // 🛠️ como mod (lo decide el Worker): esa crew con lo que ve su Líder, y `mod` para que la página lo diga
  const m = modo ? (crewDe(o, modo) ? { k, crew: modo, rol: 'lider', mod: true } : null) : miembroDe(o, k);
  // como mod no se paga nada: lo de la crew no sale de la billetera de la moderación
  if (modo) Object.assign(out, { mod: true, precio_nombre: 0, precio_logo: 0 });
  if (m && !m.mod && d.quien && m.quien !== d.quien) o.sql.exec('UPDATE crew_miembros SET quien = ? WHERE k = ?', String(d.quien), k);
  if (m) {
    const cm = crewDe(o, m.crew);
    out.crew = crewPublica(o, cm);
    out.rol = m.rol;
    if (m.rol === 'lider') out.logo_pend = !!(cm && cm.logo_pend);
    out.meritos = meritosDe(o, m.crew);
    if (m.rol === 'lider' && cm && cartaOn(o)) out.carta = cartaMia(o, cm, ahora);
    if (m.rol === 'lider' || m.rol === 'colider') {
      out.pedidos = filas(o, 'SELECT k, t FROM crew_ped WHERE crew = ? AND t > ? ORDER BY t', m.crew, ahora - VENCE_MS);
    }
    // 📨 las invitaciones que esperan, para todos los que invitan (15/11/2026: el Veterano invitaba y no veía a quién, ni
    // podía cancelar: `desinvitar` existía y la página no tenía el botón)
    // ⚠️ el Veterano ve y cancela SÓLO las suyas: con todas, podía cancelar las del Líder (revisión del 16/11/2026)
    if (puede(m.rol, 'invitar')) {
      out.invitados = m.rol === 'lider' || m.rol === 'colider'
        ? filas(o, 'SELECT k, de, t FROM crew_inv WHERE crew = ? AND t > ? ORDER BY t', m.crew, ahora - VENCE_MS)
        : filas(o, 'SELECT k, de, t FROM crew_inv WHERE crew = ? AND de = ? AND t > ? ORDER BY t', m.crew, k, ahora - VENCE_MS);
    }
    // 🔗 los links abiertos de la crew, para los que pueden invitar (Veterano para arriba)
    if (puede(m.rol, 'invitar')) {
      out.links = filas(o, 'SELECT cod, por, t, vence, usos, max FROM crew_links WHERE crew = ? AND vence > ? AND (max = 0 OR usos < max) ' +
        'ORDER BY t DESC', m.crew, ahora);
    }
  }
  // 🎁 lo de esta semana de cada uno (las tandas 2 y 3): a quién le dio su respeto, a quién empujó y los premios que
  // tiene para reclamar —también si ya no está en esa crew: se los ganó jugando—. Como mod no: no es de esa persona
  if (k && !(m && m.mod)) {
    const sem = semCrew(ahora);
    const r = fila(o, 'SELECT a FROM crew_respeto WHERE sem = ? AND de = ? AND bien = 0', sem, k);
    out.semana = { sem, resp: r ? r.a : '', emp: filas(o, 'SELECT a FROM crew_empuje WHERE sem = ? AND de = ?', sem, k).map((x) => x.a) };
    out.premios = premiosDe(o, k, ahora);
  }
  out.recibe = recibe(o, k);
  out.inv = filas(o, 'SELECT i.crew, i.de, i.t, c.nombre FROM crew_inv i JOIN crews c ON c.id = i.crew WHERE i.k = ? AND i.t > ? ' +
    'ORDER BY i.t DESC', k, ahora - VENCE_MS);
  out.ped = filas(o, 'SELECT p.crew, p.t, c.nombre FROM crew_ped p JOIN crews c ON c.id = p.crew WHERE p.k = ? AND p.t > ?',
    k, ahora - VENCE_MS);
  if (d.inicial !== undefined) out.saldo = o.saldo(String(d.quien || ''), Number(d.desde) || 0, Number(d.inicial));
  return out;
}

// ═══ 🎁 LAS TANDAS 2 Y 3: el cofre, el dúo, empujar y el respeto (ver `COFRE_PDT`) ═══════════════════════════════════

/** 👊 Lo de esta semana de una crew, para afuera (sin ningún Discord ID): quién recibió cuántos respetos y los últimos. */
function semanaPublica(o, id, ahora = Date.now()) {
  const sem = semCrew(ahora);
  const xs = filas(o, 'SELECT de, a, t, bien FROM crew_respeto WHERE crew = ? AND sem = ? ORDER BY t DESC', id, sem);
  const resp = {};
  for (const x of xs) resp[x.a] = (resp[x.a] || 0) + 1;
  return { sem, resp, ult: xs.slice(0, 8).map((x) => [x.de, x.a, x.t, x.bien ? 1 : 0]) };
}

/** 🎁 Los premios que `k` tiene para reclamar (los de hace más de `PREMIO_MS` ya no). */
function premiosDe(o, k, ahora = Date.now()) {
  return filas(o, 'SELECT p.sem, p.tipo, p.crew, p.monto, p.con, p.t, c.nombre FROM crew_premios p LEFT JOIN crews c ON c.id = p.crew ' +
    'WHERE p.k = ? AND p.cobrado = 0 AND p.t > ? ORDER BY p.t', k, ahora - PREMIO_MS)
    .map((p) => ({ sem: p.sem, tipo: p.tipo, crew: p.crew, nombre: p.nombre || p.crew, monto: p.monto, con: p.con || '' }));
}

/**
 * 🎁 Reclamar: lo que `k` tiene esperando pasa a la billetera de quien lo pide (la tabla `tienda`, como lo que cobra
 * crear). Una vez: el id del movimiento es el del premio, y el premio queda `cobrado`. Lo que ya venció, no.
 */
function cobrarPremios(o, k, quien, ahora) {
  const ps = filas(o, 'SELECT sem, tipo, monto FROM crew_premios WHERE k = ? AND cobrado = 0 AND t > ?', k, ahora - PREMIO_MS);
  if (!ps.length) return mal('sin_premio', 404);
  let total = 0;
  o.state.storage.transactionSync(() => {
    for (const p of ps) {
      o.sql.exec('INSERT OR IGNORE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)',
        'crew-premio:' + p.sem + ':' + p.tipo + ':' + k, quien, p.monto, ahora);
      o.sql.exec('UPDATE crew_premios SET cobrado = ? WHERE sem = ? AND k = ? AND tipo = ?', ahora, p.sem, k, p.tipo);
      total += p.monto;
    }
  });
  return { ok: true, cobrado: total, n: ps.length };
}

/**
 * 👉 EMPUJAR y 👊 RESPETO, entre gente de la misma crew. `c` es la crew de quien actúa (`k`); `a`, a quién.
 *  · empujar: a quien todavía no jugó la semana (eso lo dice la página, que es la que sabe quién jugó: el objeto no),
 *    a la misma persona una vez por semana, a una persona como mucho un empujón por día (de quien sea) y `EMPUJAR_DIA`
 *    por día de cada uno. Llega a SU campana, nunca por DM; si nunca entró a la página no tiene campana, y no se gasta
 *  · respeto: uno por semana de cada uno, a quien sea de su crew menos a sí mismo; queda en la página de la crew
 */
function crewSocial(o, que, c, k, a, ahora) {
  if (!a || a === k) return mal('a_ti', 409);
  const otro = miembroDe(o, a);
  if (!otro || otro.crew !== c.id) return mal('no_es_tu_crew', 409);
  if (otro.pend) return mal('no_verificado', 409);
  const sem = semCrew(ahora);
  const url = '#/crew/' + encodeURIComponent(c.id);
  if (que === 'respeto') {
    const ya = fila(o, 'SELECT a FROM crew_respeto WHERE sem = ? AND de = ? AND bien = 0', sem, k);
    if (ya) return mal('respeto_ya', 409, { a: ya.a });
    o.state.storage.transactionSync(() => {
      // `OR REPLACE`: si era la bienvenida (el Líder a quien entró esta semana), ahora es el suyo de la semana
      o.sql.exec('INSERT OR REPLACE INTO crew_respeto (sem, de, a, crew, t, bien) VALUES (?, ?, ?, ?, ?, 0)', sem, k, a, c.id, ahora);
      anotar(o, c.id, 'respeto', a, k);
    });
    avisar(o, a, 'crew-respeto:' + sem + ':' + k, '👊 ' + nombreDe(o, k) + ' te dio respeto',
      'Es de ' + c.nombre + ' y se lo dan una vez por semana. Queda en la página de la crew.', url);
    return { ok: true, a };
  }
  // 👉 empujar
  if (fila(o, 'SELECT a FROM crew_empuje WHERE sem = ? AND de = ? AND a = ?', sem, k, a)) return mal('ya_empujado', 409);
  if (fila(o, 'SELECT COUNT(*) AS n FROM crew_empuje WHERE a = ? AND t > ?', a, ahora - DIA).n >= 1) return mal('empujado_hoy', 429);
  if (fila(o, 'SELECT COUNT(*) AS n FROM crew_empuje WHERE de = ? AND t > ?', k, ahora - DIA).n >= EMPUJAR_DIA) return mal('espera_dia', 429);
  if (!idDe(o, a)) return mal('sin_cuenta', 409);
  o.state.storage.transactionSync(() => {
    o.sql.exec('INSERT INTO crew_empuje (sem, de, a, crew, t) VALUES (?, ?, ?, ?, ?)', sem, k, a, c.id, ahora);
    anotar(o, c.id, 'empujo', a, k);
  });
  avisar(o, a, 'crew-empuje:' + sem + ':' + k, '👉 ' + nombreDe(o, k) + ' te empujó',
    'Esta semana todavía no jugaste y ' + c.nombre + ' te espera: con la mitad de la crew jugando se abre el cofre.', url);
  return { ok: true, a };
}

/**
 * 🎁 Los premios de la semana que cerró, del ciclo (`bot/crews_tiers.py`, junto con los tiers): `[crew, k, tipo, extra]`
 * —`extra` es si fue el que más sumó (el cofre) o con quién hizo el dúo—. Sólo a quien sigue en esa crew y está
 * verificado; el monto lo pone el objeto. Una vez por persona, semana y tipo, con su aviso a la campana.
 */
function premiosSemana(o, sem, xs, ahora = Date.now()) {
  let n = 0;
  for (const x of Array.isArray(xs) ? xs.slice(0, 2000) : []) {
    const [cid, k, tipo, extra] = Array.isArray(x) ? x : [];
    if (!PREMIO_TIPOS.includes(tipo) || !claveOk(String(k || ''))) continue;
    const m = miembroDe(o, String(k));
    const c = crewDe(o, String(cid || ''));
    if (!m || !c || m.crew !== c.id || m.pend) continue;
    if (fila(o, 'SELECT k FROM crew_premios WHERE sem = ? AND k = ? AND tipo = ?', sem, k, tipo)) continue;
    const top = tipo === 'cofre' && extra === true;
    const con = tipo === 'duo' && claveOk(String(extra || '')) ? String(extra) : '';
    const monto = montoPremio(tipo, top);
    o.sql.exec('INSERT INTO crew_premios (sem, k, tipo, crew, monto, con, t) VALUES (?, ?, ?, ?, ?, ?, ?)', sem, k, tipo, c.id, monto, con, ahora);
    anotar(o, c.id, tipo === 'cofre' ? 'cofre' : 'duo', k, 'liga');
    const url = '#/crew/' + encodeURIComponent(c.id);
    if (tipo === 'cofre') {
      avisar(o, k, 'crew-cofre:' + sem + ':' + c.id, '🎁 Se abrió el cofre de ' + c.nombre,
        'Jugó la mitad de la crew o más. ' + (top ? 'Fuiste quien más sumó: ' : 'Por jugar, ') + 'tienes ' + monto +
        ' Puntos de Tienda para reclamar en la página de la crew.', url);
    } else {
      avisar(o, k, 'crew-duo:' + sem, '🤝 Misión de dúo cumplida',
        (con ? 'Tú y ' + nombreDe(o, con) : 'Tu dúo y tú') + ' jugaron dos eventos cada uno. Tienes ' + monto +
        ' Puntos de Tienda para reclamar en la página de la crew.', url);
    }
    n += 1;
  }
  return n;
}

// ═══ 🃏 LA TARJETA DE CREW (las reglas y las piezas, en bot/crew_carta.js) ══════════════════════════════════════════
/** Los méritos de una crew, o los de una que recién empieza. */
const meritosDe = (o, id) => CC.meritos(fila(o, 'SELECT t, tm, u FROM crew_meritos WHERE crew = ?', id));
/**
 * 🔌 EL INTERRUPTOR DE LA TARJETA DE CREW (27/12/2026). APAGADO DE FÁBRICA: se prende y se apaga con `python bot/estreno.py`, sin tocar
 * nada más. Apagada no se ve en ningún lado, no se diseña ni se revisa, /card manda la Temporada de siempre y no sale ningún aviso.
 * Lo diseñado, lo aprobado y lo que eligió cada uno queda guardado, y al prenderla vuelve igual.
 */
export const CARTA_ON = 'crew_carta';
const cartaOn = (o) => !!((o.leer(CARTA_ON) || {}).on);
/** Con la clave del ciclo: `{accion: 'prender' | 'apagar' | 'estado'}` */
export function crewCartaCiclo(o, d) {
  const a = String((d && d.accion) || 'estado');
  if (!['prender', 'apagar', 'estado'].includes(a)) return mal('datos');
  if (a !== 'estado') {
    // el plazo de una semana no corrió para nadie mientras no se veía: a quien le falte gente le vuelve a empezar
    if (a === 'prender' && !cartaOn(o)) o.sql.exec('UPDATE crews SET carta_falta_t = 0 WHERE carta_apagada = 0 AND carta_falta_t != 0');
    o.guardar(CARTA_ON, { on: a === 'prender' });
  }
  const n = fila(o, "SELECT COALESCE(SUM(carta != ''), 0) AS a, COALESCE(SUM(carta_pend != ''), 0) AS p FROM crews");
  return { ok: true, on: cartaOn(o), aprobadas: n.a, esperan: n.p };
}
/** Una tarjeta guardada, o `null`. Se vuelve a mirar: si el catálogo cambió y ya no vale, no se dibuja a medias. */
function leerCarta(txt) {
  if (!txt) return null;
  try { return CC.cartaValida(JSON.parse(txt)).carta || null; } catch (e) { return null; }
}
/** Cuántos verificados tiene una crew: los que cuentan para la tarjeta, igual que para el ranking y el tier. */
const verificados = (o, id) => fila(o, 'SELECT COUNT(*) AS n FROM crew_miembros WHERE crew = ? AND pend = 0', id).n;
/** Cómo está la tarjeta de una crew por su gente: `{gente, pide, faltan, hasta, prendida}`. */
const cartaGente = (o, c, ahora) => CC.porGente(verificados(o, c.id), c.carta_falta_t || 0, ahora);
/**
 * 👥 LA TARJETA PIDE CINCO (27/12/2026, Dlx: «si es que se van de 5 a menos, el líder tiene como una semana para buscar un
 * miembro»). Con menos, arranca el plazo; si vence, se apaga —el diseño queda guardado— y al volver a ser cinco se prende sola.
 * Cada paso se avisa una vez a quien manda. Corre en cada acción y en el vigía (`crewVencer()`), así no depende de quién se fue
 * ni de cómo: salir, que te saquen, no verificarse u olvidar una cuenta pasan todos por acá.
 */
function cartasPorGente(o, ahora) {
  if (!cartaOn(o)) return;
  for (const c of filas(o, "SELECT id, nombre, carta_falta_t, carta_apagada FROM crews WHERE carta != ''")) {
    const g = cartaGente(o, c, ahora), url = '#/crew/' + encodeURIComponent(c.id);
    const decir = (titulo, cuerpo) => { for (const k of mandan(o, c.id)) avisar(o, k, 'crew-carta-gente:' + c.id, titulo, cuerpo, url); };
    const falta = g.faltan === 1 ? 'Falta 1 miembro verificado' : 'Faltan ' + g.faltan + ' miembros verificados';
    if (!g.faltan) {
      if (!c.carta_falta_t && !c.carta_apagada) continue;
      o.sql.exec('UPDATE crews SET carta_falta_t = 0, carta_apagada = 0 WHERE id = ?', c.id);
      if (c.carta_apagada) decir('🃏 La tarjeta de ' + c.nombre + ' volvió', 'Ya son ' + g.gente + ': cada quien vuelve a tener la suya, con el mismo diseño.');
    } else if (!c.carta_falta_t) {
      o.sql.exec('UPDATE crews SET carta_falta_t = ? WHERE id = ?', ahora, c.id);
      decir('⏳ La tarjeta de ' + c.nombre + ' necesita ' + g.pide, falta + '. Tienen una semana para invitar a alguien; si no, la tarjeta se apaga y el diseño queda guardado.');
    } else if (!g.prendida && !c.carta_apagada) {
      o.sql.exec('UPDATE crews SET carta_apagada = 1 WHERE id = ?', c.id);
      decir('🃏 La tarjeta de ' + c.nombre + ' se apagó', falta + '. El diseño está guardado: cuando vuelvan a ser ' + g.pide + ', se prende sola.');
    }
  }
}
/** Cuánto falta para poder cambiar una tarjeta aprobada, en ms (0: ya se puede). */
const esperaCarta = (c, ahora) => (c.carta && c.carta_t ? Math.max(0, c.carta_t + CC.CAMBIO_MS - ahora) : 0);
/** Lo de la tarjeta para su Líder: el borrador, la que espera, lo que se pidió arreglar y cuándo puede cambiarla. */
function cartaMia(o, c, ahora) {
  return { borrador: leerCarta(c.carta_borr), espera: leerCarta(c.carta_pend), espera_t: c.carta_pend_t || 0, aprobada: leerCarta(c.carta),
    aprobada_t: c.carta_t || 0, motivo: c.carta_motivo || '', cambio_ms: esperaCarta(c, ahora),
    ...cartaGente(o, c, ahora) };
}
/**
 * El Líder y su tarjeta: `carta_guardar` (el borrador: vale con cosas cerradas, así se puede probar todo), `carta_enviar`
 * (a revisar: ahí sí, con cinco verificados, sólo con lo que la crew abrió y una vez cada 30 días) y `carta_retirar`. No cuesta nada.
 */
function crewCarta(o, c, d, yo, por, ahora) {
  if (!puede(yo.rol, 'carta')) return mal('rol', 403);
  if (!cartaOn(o)) return mal('carta_pronto', 409);
  if (d.accion === 'carta_retirar') {
    if (!c.carta_pend) return mal('sin_carta', 409);
    // lo que esperaba vuelve a ser el borrador, salvo que ya haya otro
    o.sql.exec("UPDATE crews SET carta_borr = CASE WHEN carta_borr = '' THEN carta_pend ELSE carta_borr END, carta_pend = '', carta_pend_t = 0, t = ? WHERE id = ?", ahora, c.id);
    return { ok: true };
  }
  const carta = d.carta || (d.accion === 'carta_enviar' ? leerCarta(c.carta_borr) : null);
  if (!carta) return mal('sin_carta');
  const m = meritosDe(o, c.id), faltan = CC.cerradas(carta, m);
  const txt = JSON.stringify(carta);
  if (d.accion === 'carta_guardar') {
    o.sql.exec('UPDATE crews SET carta_borr = ?, t = ? WHERE id = ?', txt, ahora, c.id);
    return { ok: true, cerradas: faltan };
  }
  const g = cartaGente(o, c, ahora);
  if (g.faltan) return mal('carta_gente', 409, { faltan: g.faltan, pide: g.pide });
  if (faltan.length) return mal('carta_cerrada', 409, { cerradas: faltan });
  const falta = yo.mod ? 0 : esperaCarta(c, ahora);
  if (falta) return mal('carta_espera', 409, { faltan_ms: falta });
  if (txt === c.carta) return mal('carta_igual', 409);
  // ⚠️ `carta_pend_t` es también la versión que mira quien revisa: dos envíos en el mismo milisegundo no pueden ser la misma
  o.sql.exec("UPDATE crews SET carta_pend = ?, carta_pend_t = ?, carta_borr = '', carta_motivo = '', t = ? WHERE id = ?", txt, Math.max(ahora, (c.carta_pend_t || 0) + 1), ahora, c.id);
  anotar(o, c.id, 'carta', '', por);
  return { ok: true, espera: true };
}
/** La revisión (los que revisan los logos): aprobar la que se vio, pedir un arreglo o quitar la que se ve. `d.v`: su
 *  `carta_pend_t`; si mientras se miraba el Líder mandó otra, `cambio`. */
function revisarCarta(o, c, d, ahora) {
  const lid = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND rol = 'lider'", c.id);
  // el aviso abre donde se hace lo que dice: el editor, para arreglarla; el Inventario, para elegirla. La página de la crew no la muestra
  const editor = '#/crew/' + encodeURIComponent(c.id) + '/ajustes/tarjeta', inv = '#/inventario';
  const motivo = String(d.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  if (d.quitar === true) {
    if (!c.carta) return mal('cambio', 409);
    // vuelve al borrador para arreglarla, y sin la espera: quitarla no fue decisión del Líder
    o.sql.exec("UPDATE crews SET carta_borr = CASE WHEN carta_borr = '' THEN carta ELSE carta_borr END, carta = '', carta_t = 0, carta_falta_t = 0, carta_apagada = 0, carta_motivo = ?, t = ? WHERE id = ?", motivo, ahora, c.id);
    anotar(o, c.id, 'carta_quitada', motivo, 'dueño');
    if (lid) avisar(o, lid.k, 'crew-carta:' + c.id, '🃏 Quitamos la tarjeta de ' + c.nombre, (motivo ? motivo + '. ' : '') + 'Puedes arreglarla y mandarla de nuevo.', editor);
    return { ok: true };
  }
  // apagada no se aprueba ni se contesta: avisaría de algo que nadie puede ver
  if (!cartaOn(o)) return mal('carta_pronto', 409);
  if (!c.carta_pend || Number(d.v) !== c.carta_pend_t) return mal('cambio', 409);
  if (d.si !== true) {
    if (!motivo) return mal('motivo');
    o.sql.exec("UPDATE crews SET carta_borr = CASE WHEN carta_borr = '' THEN carta_pend ELSE carta_borr END, carta_pend = '', carta_pend_t = 0, carta_motivo = ?, t = ? WHERE id = ?", motivo, ahora, c.id);
    anotar(o, c.id, 'carta_no', motivo, 'dueño');
    if (lid) avisar(o, lid.k, 'crew-carta:' + c.id, '🃏 Falta un arreglo en la tarjeta de ' + c.nombre, motivo + '. Cámbiala y mándala de nuevo: no gasta tu cambio del mes.', editor);
    return { ok: true };
  }
  const primera = !c.carta;
  o.sql.exec("UPDATE crews SET carta = carta_pend, carta_t = ?, carta_pend = '', carta_pend_t = 0, carta_motivo = '', t = ? WHERE id = ?", ahora, ahora, c.id);
  anotar(o, c.id, 'carta_si', '', 'dueño');
  for (const g of filas(o, 'SELECT k FROM crew_miembros WHERE crew = ? AND pend = 0', c.id)) {
    if (primera) avisar(o, g.k, 'crew-carta:' + c.id, '🃏 ' + c.nombre + ' estrenó su tarjeta', 'La ganaron entre todos. Para usar la tuya, con tu foto y tu nombre, toca «De mi crew» en tu Inventario.', inv);
    else if (lid && g.k === lid.k) avisar(o, g.k, 'crew-carta:' + c.id, '🃏 La tarjeta nueva de ' + c.nombre + ' ya se ve', 'La aprobamos: quien usa la de la crew ya tiene la nueva, con su foto.', inv);
  }
  return { ok: true };
}
/** Para el Dashboard: las tarjetas que esperan, con lo que hace falta para dibujarlas. */
export function crewCartasDueno(o) {
  if (!cartaOn(o)) return [];
  return filas(o, "SELECT id, nombre, sigla, logo, descr, carta_pend, carta_pend_t FROM crews WHERE carta_pend != '' ORDER BY carta_pend_t")
    .map((c) => ({ id: c.id, nombre: c.nombre, sigla: c.sigla, logo: c.logo, desc: c.descr, v: c.carta_pend_t, carta: leerCarta(c.carta_pend) })).filter((x) => x.carta);
}
/** 🏆 Los méritos de cada crew, del ciclo: `{id: [tier, mejor tier, semanas unidas]}`. Cuántas anotó. */
function anotarMeritos(o, xs) {
  if (!xs || typeof xs !== 'object' || Array.isArray(xs)) return 0;
  let n = 0;
  for (const [cid, v] of Object.entries(xs).slice(0, 300)) {
    if (!Array.isArray(v) || v.length !== 3 || !v.every((x) => Number.isInteger(x) && x >= 0 && x < 10000) || !crewDe(o, cid)) continue;
    o.sql.exec('INSERT OR REPLACE INTO crew_meritos (crew, t, tm, u) VALUES (?, ?, ?, ?)', cid, v[0], Math.max(v[0], v[1]), v[2]);
    n += 1;
  }
  return n;
}

/**
 * 🖼️ LA VERSIÓN DE LA IMAGEN DE LA TARJETA DE CREW DE `k`, para /card, o `''` (27/12/2026): si la eligió, sigue en la crew de la
 * que se sacó y esa crew la tiene a la vista. Si una falla, /card vuelve sola a su Temporada. De UNA persona: casi nadie tiene
 * fila en `crew_img`, y ahí termina.
 */
export function crewImagenDe(o, k, ahora = Date.now()) {
  const i = fila(o, 'SELECT crew, sello FROM crew_img WHERE k = ?', k);
  if (!i || !fila(o, 'SELECT 1 AS si FROM crew_miembros WHERE k = ? AND crew = ? AND ed = 1', k, i.crew)) return '';
  const c = cartaOn(o) ? crewDe(o, i.crew) : null;
  return c && c.carta && cartaGente(o, c, ahora).prendida && leerCarta(c.carta) ? i.sello : '';
}
/** 🖼️ Lo que subió bot/cartas_crew.py: `{clave: {crew, sello}}`. Devuelve cuántas quedaron anotadas. */
export function crewImagenes(o, xs) {
  let n = 0;
  for (const [k, x] of Object.entries(xs && typeof xs === 'object' && !Array.isArray(xs) ? xs : {}).slice(0, 100)) {
    if (!k || k.length > 100 || !x || typeof x.crew !== 'string' || !/^[0-9a-f]{10}i?m?$/.test(String(x.sello))) continue;
    o.sql.exec('INSERT OR REPLACE INTO crew_img (k, crew, sello, t) VALUES (?, ?, ?, ?)', k, x.crew.slice(0, 60), x.sello, Date.now());
    n++;
  }
  return n;
}

/** Una crew para afuera: sin ningún Discord ID. */
export function crewPublica(o, c) {
  if (!c) return null;
  const gente = filas(o, 'SELECT k, rol, desde, pend, ed FROM crew_miembros WHERE crew = ? ORDER BY desde', c.id)
    .sort((a, b) => ROLES.indexOf(a.rol) - ROLES.indexOf(b.rol) || a.desde - b.desde);
  let reps = [];
  try { reps = JSON.parse(c.reps || '[]'); } catch (e) { reps = []; }
  // 🃏 la tarjeta aprobada, como se ve hoy: con su gente (o en su semana de plazo), y sin lo que se apagó al bajar de tier
  const mer = meritosDe(o, c.id), carta = c.carta && cartaOn(o) && cartaGente(o, c, Date.now()).prendida ? leerCarta(c.carta) : null;
  // 🖼️ y la versión de la imagen de cada quien que la eligió, sólo mientras vale; `imt`, cuándo se sacó (para el que las saca)
  const ims = carta && gente.some((g) => g.ed) ? filas(o, 'SELECT i.k, i.sello, i.t FROM crew_img i JOIN crew_miembros m ON m.k = i.k ' +
    'AND m.crew = i.crew WHERE m.crew = ? AND m.ed = 1', c.id) : [];
  return { id: c.id, nombre: c.nombre, sigla: c.sigla, entrada: c.entrada, oficial: !!c.oficial, creada: c.creada,
    // 🪪 el cuarto lugar: hasta cuándo tiene para verificarse (sólo quien no lo está). Sin contar para el ranking ni el
    // tier mientras tanto: `crews_vivas.armar()` y `crews_tiers.de_la_semana()` lo saltean, y acá los representantes
    reps: reps.filter((k) => gente.some((g) => g.k === k && !g.pend)),
    gente: gente.map((g) => (g.pend ? [g.k, g.rol, g.desde, g.pend] : [g.k, g.rol, g.desde])),
    vence: c.vence || 0, logo: c.logo || '', desc: c.descr || '', req: reqDe(c), ...(c.pt ? { pt: c.pt } : {}),
    // 🏆 los méritos: `[mejor tier, semanas unidas]` (el tier de hoy ya viaja en `crews_tiers`)
    mer: [mer.tm, mer.u], ...(carta ? { carta: CC.comoSeVe(carta, mer) } : {}),
    // y quiénes la muestran en el lugar de su Temporada. Va también con la tarjeta apagada, para poder decirles que vuelve
    // sola; quien la dibuja mira `carta` primero (`edicionDe()` de web/src/crews.js)
    ...(gente.some((g) => g.ed) ? { ed: gente.filter((g) => g.ed).map((g) => g.k) } : {}),
    // ✂️ y su forma, para que en las listas el efecto y el marco de cada uno la sigan (web/src/forma.js): `p`, la silueta si no es un
    // rectángulo (`[x, y, …]`); `f`, dónde va una fila de puntos
    ...(ims.length ? { sil: { ...(carta.silueta !== 'recta' ? { p: CC.SILUETAS[carta.silueta].flat().map((x) => Math.round(x * 10) / 10) } : {}), f: CC.filaPuntos(carta) } } : {}),
    ...(ims.length ? { im: Object.fromEntries(ims.map((i) => [i.k, i.sello])), imt: Object.fromEntries(ims.map((i) => [i.k, i.t])) } : {}),
    // 👊 los respetos de esta semana, para la página de la crew: `[de, a, t, bienvenida]`, los más nuevos primero.
    // ⚠️ `semana` cambia sola cada lunes: bot/crews_vivas.py la saca antes de escribir datos/crews_vivas.json, que va al repo
    semana: semanaPublica(o, c.id),
    // 👥 quién la armó (su clave, si sigue adentro), para el TAG 👥 FUNDADOR DE CREW (`sheet/hechos_tags.crews_hechos()`).
    // Las de la Liga no tienen: las armó Dlx
    fund: c.oficial ? '' : (fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND quien = ? AND quien != ''", c.id, c.por) || {}).k || '' };
}

/** Todas, para `/avisos/crews` (público, 60 s): lo lee la página y el ciclo. */
export function crewsPublico(o) {
  const cfg = crewConfig(o);
  crewVencer(o);
  const crews = filas(o, 'SELECT * FROM crews ORDER BY creada').map((c) => crewPublica(o, c));
  return { t: Date.now(), max: CREW_MAX, precio: cfg.precio, ranking: cfg.ranking, ...(cartaOn(o) ? { tj: 1 } : {}), crews };
}

/**
 * 👥 Una acción. `d` lo arma el Worker: `accion`, `quien` y `de` (verificado), más lo de cada una. Devuelve
 * `{ok…}` o `{error, estado}`. ⚠️ El saldo y el lugar se miran ACÁ: el objeto es uno solo, y dos pedidos a la vez no
 * gastan la misma plata ni meten al 21.
 */
export function crewAccion(o, d) {
  const quien = String(d.quien || ''), k = String(d.de || '');
  const ahora = Date.now();
  if (!/^[0-9]{5,25}$/.test(quien)) return mal('faltan datos');
  const modo = typeof d.mod_ok === 'string' ? d.mod_ok : '';
  if (!k && !modo) return mal('verificate', 403);
  crewVencer(o, ahora);
  const a = String(d.accion || '');
  // 🛠️ como mod: la crew la elige el pedido y el rol es Líder; sólo lo de adentro (`MOD_ACCIONES`)
  if (modo && !MOD_ACCIONES.includes(a)) return mal('accion');
  const yo = modo ? { k, crew: modo, rol: 'lider', quien, mod: true } : miembroDe(o, k);
  const c = yo ? crewDe(o, yo.crew) : null;
  if (modo && !c) return mal('no_existe', 404);
  // quién queda anotado en `crew_log`
  const por = modo ? 'mod:' + (k || quien) : k;

  if (a === 'crear') {
    const ch = chequeoCrear(o, d);
    if (ch.error) return ch;
    const { nombre, sigla, entrada, precio, s, descr } = ch;
    // el logo: el que pasó el filtro (`logo_url`, lo pone el objeto) o el escudo armado, que no necesita filtro
    const logo = d.logo_url || (escudoOk(d.escudo) ? conSigla(d.escudo, sigla) : '');
    if (!logo) return mal('logo');
    if (!d.logo_url && !cartaOn(o) && !EP.esDeAntes(logo)) return mal('escudo_pronto', 409);
    // 🏆 una crew que nace no tiene méritos: los adornos del escudo se los gana después
    const ad = d.logo_url ? '' : EP.adornoCerrado(logo, null);
    if (ad) return mal('adorno', 409, { cual: ad });
    if (!o.cuentaCambio(quien, 'crew-crear', 3)) return mal('espera_dia', 429);
    const vence = 0;
    const ok = d.logo_url ? d.logo_v === 'ok' : true;
    o.state.storage.transactionSync(() => {
      o.sql.exec('INSERT INTO crews (id, nombre, norm, sigla, entrada, reps, oficial, creada, por, nombre_t, t, vence, vence_aviso, ' +
        "logo, logo_pend, logo_t, logo_pend_t, descr) VALUES (?, ?, ?, ?, ?, '[]', 0, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)", nombre, nombre,
      normCrew(nombre), sigla, entrada, ahora, quien, ahora, ahora, vence, ok ? logo : '', ok ? '' : logo, ok && d.logo_url ? ahora : 0,
      ok ? 0 : ahora, descr);
      o.sql.exec('INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, ?, ?, ?, ?)', k, nombre, 'lider', quien, ahora);
      o.sql.exec('DELETE FROM crew_inv WHERE k = ?', k);
      o.sql.exec('DELETE FROM crew_ped WHERE k = ?', k);
      if (precio) {
        o.sql.exec('INSERT OR REPLACE INTO tienda (id, ref, quien, monto, t) VALUES (?, 0, ?, ?, ?)',
          'crew:' + quien + ':' + ahora, quien, -precio, ahora);
      }
      anotar(o, nombre, 'creada', k, k);
    });
    o.aBandeja(quien, 'crew-nueva:' + nombre, 'crew', '🎉 Nació ' + nombre,
      'Invita a tu gente desde la página de la crew: ahí tienes sugeridos y un link para compartir.', '#/crew/' + encodeURIComponent(nombre), '', ahora);
    return { ok: true, crew: nombre, saldo: s - precio, precio, vence, logo: ok ? 'ok' : 'revisar' };
  }

  // ── lo que se hace desde afuera de una crew ──
  if (a === 'responder') {
    const id = String(d.crew || '');
    const inv = fila(o, 'SELECT * FROM crew_inv WHERE crew = ? AND k = ?', id, k);
    if (!inv || inv.t < ahora - VENCE_MS) return mal('sin_invitacion', 404);
    if (d.si !== true) {
      o.sql.exec('DELETE FROM crew_inv WHERE crew = ? AND k = ?', id, k);
      return { ok: true, no: true };
    }
    const cc = crewDe(o, id);
    if (!cc) return mal('no_existe', 404);
    if (yo) return cambiarse(o, yo, cc, k, quien, inv.de, ahora);
    return entrar(o, cc, k, quien, inv.de, ahora);
  }
  if (a === 'pedir') {
    const cc = crewDe(o, String(d.crew || ''));
    if (!cc) return mal('no_existe', 404);
    if (yo) return mal('ya_en_crew', 409);
    if (cc.entrada === 'invitacion') return mal('solo_invitacion', 409);
    // ¿ya lo invitaron? entonces entra
    const inv = fila(o, 'SELECT de FROM crew_inv WHERE crew = ? AND k = ? AND t > ?', cc.id, k, ahora - VENCE_MS);
    // 🎯 los requisitos: al pedir y al unirse a una abierta; con invitación no (ya eligió el Líder)
    if (!inv) {
      const falta = faltaReq(reqDe(cc), personaDe(o, k));
      if (falta.length) return mal('requisitos', 409, { falta });
    }
    if (cc.entrada === 'abierta' || inv) return entrar(o, cc, k, quien, inv ? inv.de : k, ahora);
    const e = espera(o, k, ahora);
    if (e) return mal('espera', 409, { faltan_ms: e });
    if (cuantos(o, cc.id) >= CREW_MAX) return mal('llena', 409, { max: CREW_MAX });
    if (!o.cuentaCambio(quien, 'crew-pedir', 10)) return mal('espera_dia', 429);
    o.sql.exec('INSERT OR REPLACE INTO crew_ped (crew, k, quien, t) VALUES (?, ?, ?, ?)', cc.id, k, quien, ahora);
    for (const m of mandan(o, cc.id)) avisar(o, m, 'crew-ped:' + cc.id + ':' + k, nombreDe(o, k) + ' pidió entrar a ' + cc.nombre, 'Acéptalo o no desde la página de la crew.', '#/crew/' + encodeURIComponent(cc.id));
    return { ok: true, pedido: true };
  }
  if (a === 'cancelar_pedido') {
    o.sql.exec('DELETE FROM crew_ped WHERE crew = ? AND k = ?', String(d.crew || ''), k);
    return { ok: true };
  }
  if (a === 'link_unirse') {
    // 🔗 CON EL LINK SE ENTRA SÍ O SÍ (Dlx, 19/10/2026): sin pedir permiso, sin los requisitos y también a una que es «sólo
    // por invitación» —el link ES la invitación—. Lo que no se saltea: estar verificado (`de`), que haya lugar, los 7
    // días entre crews y que el Líder pase el liderazgo antes de irse. Desde otra crew es cambiarse, como una invitación
    const ln = fila(o, 'SELECT * FROM crew_links WHERE cod = ?', String(d.cod || ''));
    if (!ln || ln.vence <= ahora) return mal('link_vencido', 410);
    if (ln.max && ln.usos >= ln.max) return mal('link_usado', 410);
    const cc = crewDe(o, ln.crew);
    if (!cc) return mal('no_existe', 404);
    const r = yo ? cambiarse(o, yo, cc, k, quien, ln.por, ahora) : entrar(o, cc, k, quien, ln.por, ahora);
    if (r.ok) {
      o.sql.exec('UPDATE crew_links SET usos = usos + 1 WHERE cod = ?', ln.cod);
      anotar(o, cc.id, 'link', k, ln.por);
    }
    return Object.assign(r, r.ok ? { crew: cc.id, nombre: cc.nombre } : {});
  }
  if (a === 'pref_inv') {
    // 📨 recibir (o no) invitaciones de otras crews mientras estás en una
    o.sql.exec('INSERT OR REPLACE INTO crew_prefs (k, inv) VALUES (?, ?)', k, d.si === false ? 0 : 1);
    return { ok: true, recibe: d.si !== false };
  }
  if (a === 'cobrar') return cobrarPremios(o, k, quien, ahora);

  // ── lo que se hace desde adentro ──
  if (!yo || !c) return mal('sin_crew', 409);
  const rol = yo.rol;
  if (!yo.mod && yo.quien !== quien) o.sql.exec('UPDATE crew_miembros SET quien = ? WHERE k = ?', quien, k);

  if (a === 'carta_usar') {
    // prenderla pide que la crew la tenga a la vista; volver a la normal se puede siempre
    if (d.si === true && !(cartaOn(o) && c.carta && cartaGente(o, c, ahora).prendida)) return mal('carta_apagada', 409);
    o.sql.exec('UPDATE crew_miembros SET ed = ? WHERE k = ?', d.si === true ? 1 : 0, k);
    return { ok: true, usa: d.si === true };
  }
  if (a === 'empujar' || a === 'respeto') return crewSocial(o, a, c, k, String(d.a || ''), ahora);

  if (a === 'invitar') {
    if (!puede(rol, 'invitar')) return mal('rol', 403);
    const a2 = String(d.a || '');
    if (!a2 || a2 === k) return mal('a quién');
    // 🛡️ SÓLO MIEMBROS VERIFICADOS DE DRA (Dlx, 19/10/2026: «que sólo los que estén en DRA, verificados completamente,
    // puedan crear crews, así mismo los participantes»). Crear, pedir y aceptar ya lo pedían (`de` sale de `d:`, que es
    // sólo de verificados); invitar no: le llegaba a quien no podía aceptar. Lo dice `persona` (subir_datos.py): sin
    // fila, nunca se verificó; con `nv`, juega sin estar verificado
    const p2 = personaDe(o, a2);
    if (!p2.n || p2.nv) return mal('no_verificado', 409);
    // 📨 a quien ya está en OTRA crew también se lo invita, si recibe invitaciones (Dlx, 19/10/2026)
    const suyo = miembroDe(o, a2);
    if (suyo && suyo.crew === c.id) return mal('ya_en_crew', 409);
    if (suyo && !recibe(o, a2)) return mal('no_recibe', 409);
    // 🔒 a quien te bloqueó no lo invitas, y no se le dice por qué (bot/gustos.js)
    if (o.quienesDeClave && o.quienesDeClave(a2).some((q) => bloqueo(o, q, k))) return mal('no_recibe', 409);
    if (cuantos(o, c.id) >= CREW_MAX) return mal('llena', 409, { max: CREW_MAX });
    if (fila(o, 'SELECT 1 AS x FROM crew_inv WHERE crew = ? AND k = ? AND t > ?', c.id, a2, ahora - VENCE_MS)) return { ok: true, ya: true };
    if (!o.cuentaCambio(quien, 'crew-inv', INV_DIA)) return mal('espera_dia', 429);
    // ¿ya había pedido entrar? entonces entra
    if (fila(o, 'SELECT 1 AS x FROM crew_ped WHERE crew = ? AND k = ? AND t > ?', c.id, a2, ahora - VENCE_MS)) {
      return entrar(o, c, a2, '', k, ahora);
    }
    o.sql.exec('INSERT OR REPLACE INTO crew_inv (crew, k, de, t) VALUES (?, ?, ?, ?)', c.id, a2, k, ahora);
    anotar(o, c.id, 'invito', a2, por);
    avisar(o, a2, 'crew-inv:' + c.id, 'Te invitaron a ' + c.nombre, suyo ? 'Si aceptas, dejas tu crew de ahora. Tienes una semana para decidir.'
      : 'Acepta o no desde tu cuenta: tienes una semana.', '#/cuenta/crew');
    return { ok: true, invitado: a2 };
  }
  if (a === 'link_crear') {
    if (!puede(rol, 'invitar')) return mal('rol', 403);
    // los que todavía sirven: vencidos o gastados no ocupan lugar
    if (fila(o, 'SELECT COUNT(*) AS n FROM crew_links WHERE crew = ? AND vence > ? AND (max = 0 OR usos < max)', c.id, ahora).n >= LINKS_MAX) {
      return mal('links_max', 409, { max: LINKS_MAX });
    }
    if (!o.cuentaCambio(quien, 'crew-link', 10)) return mal('espera_dia', 429);
    let cod = '';
    for (const b of crypto.getRandomValues(new Uint8Array(10))) cod += LINK_LETRAS[b % LINK_LETRAS.length];
    const max = LINK_USOS.includes(d.max) ? d.max : 0;
    o.sql.exec('INSERT INTO crew_links (cod, crew, por, t, vence, usos, max) VALUES (?, ?, ?, ?, ?, 0, ?)', cod, c.id, k, ahora, ahora + LINK_MS, max);
    anotar(o, c.id, 'link_nuevo', '', por);
    return { ok: true, cod, vence: ahora + LINK_MS, max };
  }
  if (a === 'link_borrar') {
    if (!puede(rol, 'invitar')) return mal('rol', 403);
    o.sql.exec('DELETE FROM crew_links WHERE cod = ? AND crew = ?', String(d.cod || ''), c.id);
    return { ok: true };
  }
  if (a === 'desinvitar') {
    if (!puede(rol, 'invitar')) return mal('rol', 403);
    // el Líder y el Colíder, cualquiera; el Veterano, sólo las que mandó él (ver `crewMia`)
    if (rol === 'lider' || rol === 'colider') o.sql.exec('DELETE FROM crew_inv WHERE crew = ? AND k = ?', c.id, String(d.a || ''));
    else o.sql.exec('DELETE FROM crew_inv WHERE crew = ? AND k = ? AND de = ?', c.id, String(d.a || ''), k);
    return { ok: true };
  }
  if (a === 'decidir') {
    if (!puede(rol, 'decidir')) return mal('rol', 403);
    const a2 = String(d.a || '');
    const p = fila(o, 'SELECT * FROM crew_ped WHERE crew = ? AND k = ?', c.id, a2);
    if (!p || p.t < ahora - VENCE_MS) return mal('sin_pedido', 404);
    if (d.si !== true) {
      o.sql.exec('DELETE FROM crew_ped WHERE crew = ? AND k = ?', c.id, a2);
      return { ok: true, no: true };
    }
    const r = entrar(o, c, a2, p.quien, k, ahora);
    if (r.ok) avisar(o, a2, 'crew-si:' + c.id, 'Entraste a ' + c.nombre, 'Aceptaron tu pedido.', '#/crew/' + encodeURIComponent(c.id));
    return r;
  }
  if (a === 'salir') {
    if (rol === 'lider') {
      // el líder no se va dejando la crew sin cabeza: o pasa el liderazgo, o es el último y la crew se cierra
      if (cuantos(o, c.id) > 1) return mal('lider_pasa_primero', 409);
      return borrar(o, c, k, ahora);
    }
    o.state.storage.transactionSync(() => {
      o.sql.exec('DELETE FROM crew_miembros WHERE k = ?', k);
      o.sql.exec('INSERT OR REPLACE INTO crew_salidas (k, t) VALUES (?, ?)', k, ahora);
      o.sql.exec('UPDATE crews SET t = ? WHERE id = ?', ahora, c.id);
      sacarDeReps(o, c, k);
      anotar(o, c.id, 'salio', k, por);
    });
    return { ok: true, espera_ms: ESPERA_MS };
  }
  if (a === 'sacar') {
    const a2 = String(d.a || '');
    const el = miembroDe(o, a2);
    if (!el || el.crew !== c.id || a2 === k) return mal('no_esta', 404);
    if (!puede(rol, 'sacar', el.rol)) return mal('rol', 403);
    o.state.storage.transactionSync(() => {
      o.sql.exec('DELETE FROM crew_miembros WHERE k = ?', a2);
      // 🔑 también espera: si no, «sacame y metete en otra» saltea los 7 días
      o.sql.exec('INSERT OR REPLACE INTO crew_salidas (k, t) VALUES (?, ?)', a2, ahora);
      o.sql.exec('UPDATE crews SET t = ? WHERE id = ?', ahora, c.id);
      sacarDeReps(o, c, a2);
      anotar(o, c.id, 'sacado', a2, por);
    });
    avisar(o, a2, 'crew-fuera:' + c.id, 'Ya no estás en ' + c.nombre, 'Te sacaron de la crew. Puedes entrar a otra en 7 días.', '#/cuenta/crew');
    return { ok: true };
  }
  if (a === 'rol') {
    const a2 = String(d.a || ''), nuevo = String(d.rol || '');
    const el = miembroDe(o, a2);
    if (!el || el.crew !== c.id || a2 === k) return mal('no_esta', 404);
    if (!['colider', 'veterano', 'miembro'].includes(nuevo)) return mal('rol');
    if (!puede(rol, 'rol', el.rol) || (rol === 'colider' && nuevo === 'colider')) return mal('rol', 403);
    o.sql.exec('UPDATE crew_miembros SET rol = ? WHERE k = ?', nuevo, a2);
    anotar(o, c.id, 'rol:' + nuevo, a2, por);
    avisar(o, a2, 'crew-rol:' + c.id, 'Ahora eres ' + ROL_NOMBRE[nuevo] + ' de ' + c.nombre, '', '#/crew/' + encodeURIComponent(c.id));
    return { ok: true };
  }
  if (a === 'lider') {
    if (!puede(rol, 'lider')) return mal('rol', 403);
    const a2 = String(d.a || '');
    const el = miembroDe(o, a2);
    if (!el || el.crew !== c.id || a2 === k) return mal('no_esta', 404);
    o.state.storage.transactionSync(() => {
      if (yo.mod) o.sql.exec("UPDATE crew_miembros SET rol = 'colider' WHERE crew = ? AND rol = 'lider'", c.id);
      o.sql.exec("UPDATE crew_miembros SET rol = 'lider' WHERE k = ?", a2);
      if (!yo.mod) o.sql.exec("UPDATE crew_miembros SET rol = 'colider' WHERE k = ?", k);
      anotar(o, c.id, 'lider', a2, por);
    });
    avisar(o, a2, 'crew-lider:' + c.id, 'Ahora eres el Líder de ' + c.nombre, '', '#/crew/' + encodeURIComponent(c.id));
    return { ok: true };
  }
  if (a === 'reps') {
    if (!puede(rol, 'reps')) return mal('rol', 403);
    const { ranking } = crewConfig(o);
    const lista = Array.isArray(d.reps) ? [...new Set(d.reps.map(String))] : null;
    if (!lista || lista.length > ranking.n) return mal('reps', 400, { max: ranking.n });
    const gente = new Set(filas(o, 'SELECT k FROM crew_miembros WHERE crew = ?', c.id).map((r) => r.k));
    if (!lista.every((x) => gente.has(x))) return mal('reps');
    o.sql.exec('UPDATE crews SET reps = ?, t = ? WHERE id = ?', JSON.stringify(lista), ahora, c.id);
    anotar(o, c.id, 'reps', lista.join(','), por);
    return { ok: true, reps: lista };
  }
  if (a === 'entrada') {
    if (!puede(rol, 'entrada') || !ENTRADAS.includes(d.entrada)) return mal('rol', 403);
    o.sql.exec('UPDATE crews SET entrada = ?, t = ? WHERE id = ?', d.entrada, ahora, c.id);
    return { ok: true };
  }
  if (a === 'nombre') {
    if (!puede(rol, 'nombre')) return mal('rol', 403);
    const nombre = nombreCrew(d.nombre);
    if (!nombre) return mal('nombre');
    const sigla = siglaCrew(d.sigla === undefined ? c.sigla : d.sigla, true);
    if (sigla === null) return mal('sigla');
    if (nombre !== c.nombre) {
      if (c.nombre_t && ahora - c.nombre_t < NOMBRE_MS) return mal('nombre_espera', 409, { faltan_ms: c.nombre_t + NOMBRE_MS - ahora });
      if (fila(o, 'SELECT id FROM crews WHERE norm = ? AND id != ?', normCrew(nombre), c.id)) return mal('nombre_usado', 409);
    }
    if (nombre === c.nombre && sigla === c.sigla) return { ok: true, precio: 0 };
    // 💸 el nombre o la sigla cuestan (`PRECIO_NOMBRE`): se mira el saldo antes de tocar nada
    const precio = yo.mod ? 0 : crewConfig(o).precio_nombre;
    const al = precio ? alcanza(o, d, precio) : { s: 0 };
    if (al.error) return al;
    o.state.storage.transactionSync(() => {
      o.sql.exec('UPDATE crews SET nombre = ?, norm = ?, sigla = ?, nombre_t = ?, t = ? WHERE id = ?', nombre, normCrew(nombre), sigla,
        nombre !== c.nombre ? ahora : c.nombre_t, ahora, c.id);
      // 🛡️ si el escudo lleva la sigla, cambia con ella
      if (c.logo && conSigla(c.logo, sigla) !== c.logo) o.sql.exec('UPDATE crews SET logo = ? WHERE id = ?', conSigla(c.logo, sigla), c.id);
      cobrar(o, quien, precio, 'crew-nombre', ahora);
      anotar(o, c.id, 'nombre', nombre, por);
    });
    return precio ? { ok: true, precio, saldo: al.s - precio } : { ok: true, precio: 0 };
  }
  if (a === 'logo') {
    if (!puede(rol, 'nombre')) return mal('rol', 403);
    const logo = d.logo_url || (escudoOk(d.escudo) ? conSigla(d.escudo, c.sigla) : '');
    if (!logo) return mal('logo');
    // 🔌 las piezas nuevas del escudo salen con la tarjeta de crew: apagada, sólo las de siempre
    if (!d.logo_url && !cartaOn(o) && !EP.esDeAntes(logo)) return mal('escudo_pronto', 409);
    // 🏆 el adorno del escudo tiene que estar ganado
    const ad = d.logo_url ? '' : EP.adornoCerrado(logo, meritosDe(o, c.id));
    if (ad) return mal('adorno', 409, { cual: ad });
    // el escudo armado sale del catálogo de la Liga: no hay nada que revisar
    const visto = d.logo_url ? d.logo_v === 'ok' : true;
    // 🛡️ el escudo que ya tiene, guardado otra vez: no cambia nada y no se cobra. Cobraba otros 1.000 a quien tocaba dos
    // veces, o de nuevo porque la respuesta tardó (31/12/2026). Si había una imagen esperando revisión, se descarta y se devuelve
    const igual = logo === c.logo;
    if (igual && !c.logo_pend) return { ok: true, viejos: [], logo: 'ok', precio: 0 };
    // 💸 cuesta (`PRECIO_LOGO`); `chequeoLogo()` ya lo miró antes de pasarlo por la IA, y acá otra vez: entre las dos
    // pudo gastar en otra cosa
    const precio = yo.mod || igual ? 0 : crewConfig(o).precio_logo;
    const al = precio ? alcanza(o, d, precio) : { s: 0 };
    if (al.error) return al;
    // lo que se reemplaza se borra de R2 (lo hace `crewConImagen()`, que es la que puede esperar)
    const viejos = [];
    o.state.storage.transactionSync(() => {
      // el que esperaba revisión no se llegó a ver: lo que se pagó por él vuelve
      if (c.logo_pend) { viejos.push(c.logo_pend); devolverLogo(o, c, ahora); }
      if (visto) {
        if (c.logo && !igual) viejos.push(c.logo);
        // ⚠️ `logo_t` sólo para lo que pasó el filtro: es «lo que aprobó el filtro» del Dashboard, y un escudo no es una imagen
        o.sql.exec("UPDATE crews SET logo = ?, logo_pend = '', logo_t = ?, logo_pend_t = 0, logo_pago = 0, logo_pago_q = '', t = ? WHERE id = ?",
          logo, d.logo_url ? ahora : 0, ahora, c.id);
      } else {
        // ⚠️ `logo_pend_t` y no `logo_t`: tocar `logo_t` ponía el logo VIEJO en «lo que aprobó el filtro» del Dashboard,
        // al lado del nuevo, y su «Quitar» descartaba el nuevo (la revisión del 19/10/2026)
        o.sql.exec('UPDATE crews SET logo_pend = ?, logo_pend_t = ?, logo_pago = ?, logo_pago_q = ?, t = ? WHERE id = ?',
          logo, ahora, precio, precio ? quien : '', ahora, c.id);
      }
      cobrar(o, quien, precio, 'crew-logo', ahora);
      anotar(o, c.id, 'logo', visto ? (d.logo_url ? 'ok' : 'escudo') : 'revisar', por);
    });
    return Object.assign({ ok: true, viejos, logo: visto ? 'ok' : 'revisar', precio }, precio ? { saldo: al.s - precio } : {});
  }
  if (a === 'carta_guardar' || a === 'carta_enviar' || a === 'carta_retirar') return crewCarta(o, c, d, yo, por, ahora);
  if (a === 'req') {
    if (!puede(rol, 'entrada')) return mal('rol', 403);
    const r = reqValido(d.req);
    if (!r) return mal('req');
    o.sql.exec('UPDATE crews SET req = ?, t = ? WHERE id = ?', JSON.stringify(r), ahora, c.id);
    anotar(o, c.id, 'req', JSON.stringify(r), por);
    return { ok: true, req: r };
  }
  if (a === 'portada') {
    if (!puede(rol, 'nombre')) return mal('rol', 403);
    if (d.pt !== '' && !PORTADAS.includes(d.pt)) return mal('faltan datos');
    o.sql.exec('UPDATE crews SET pt = ?, t = ? WHERE id = ?', d.pt, ahora, c.id);
    anotar(o, c.id, 'portada', d.pt, por);
    return { ok: true };
  }
  if (a === 'desc') {
    if (!puede(rol, 'nombre')) return mal('rol', 403);
    const descr = descCrew(d.desc);
    if (!descr) return mal('desc');
    o.sql.exec('UPDATE crews SET descr = ?, t = ? WHERE id = ?', descr, ahora, c.id);
    anotar(o, c.id, 'desc', '', por);
    return { ok: true };
  }
  if (a === 'borrar') {
    if (!puede(rol, 'borrar')) return mal('rol', 403);
    return borrar(o, c, por, ahora);
  }
  return mal('accion');
}

/**
 * Lo que tiene que estar bien para crear una crew, sin escribir nada: lo mira `crewAccion()` y, antes, `crewConImagen()`
 * —para no pasar un logo por la IA ni guardarlo en R2 si igual la crew no se iba a crear—. `{ok, …lo limpio}` o `{error}`.
 */
export function chequeoCrear(o, d) {
  const quien = String(d.quien || ''), k = String(d.de || '');
  const ahora = Date.now();
  if (!/^[0-9]{5,25}$/.test(quien)) return mal('faltan datos');
  if (!k) return mal('verificate', 403);
  if (miembroDe(o, k)) return mal('ya_en_crew', 409);
  const e = espera(o, k, ahora);
  if (e) return mal('espera', 409, { faltan_ms: e });
  const nombre = nombreCrew(d.nombre);
  if (!nombre) return mal('nombre');
  const sigla = siglaCrew(d.sigla, true);
  if (sigla === null) return mal('sigla');
  const descr = descCrew(d.desc);
  if (!descr) return mal('desc');
  if (fila(o, 'SELECT id FROM crews WHERE norm = ? OR id = ?', normCrew(nombre), nombre)) return mal('nombre_usado', 409);
  const { precio } = crewConfig(o);
  const ini = Number(d.inicial);
  if (!Number.isInteger(ini)) return mal('todavia', 503);
  const s = o.saldo(quien, Number(d.desde) || 0, ini);
  if (precio > s) return mal('saldo', 409, { saldo: s, precio });
  return { ok: true, nombre, sigla, descr, precio, s, entrada: ENTRADAS.includes(d.entrada) ? d.entrada : 'pedido' };
}

/** Lo mismo para cambiar el logo: estar en una crew y ser su Líder. */
export function chequeoLogo(o, d) {
  if (typeof d.mod_ok === 'string') return crewDe(o, d.mod_ok) ? { ok: true } : mal('no_existe', 404);
  const m = d.de ? miembroDe(o, String(d.de)) : null;
  if (!m) return mal('sin_crew', 409);
  if (!puede(m.rol, 'nombre')) return mal('rol', 403);
  // 💸 que le alcance ANTES de pasar el logo por la IA y guardarlo en R2
  const { precio_logo: precio } = crewConfig(o);
  const al = precio ? alcanza(o, d, precio) : { s: 0 };
  return al.error ? al : { ok: true };
}

/**
 * 📨 CAMBIARSE DE CREW POR UNA INVITACIÓN: sale de la suya y entra a la nueva. Todo lo que puede fallar se mira ANTES de
 * sacarlo de la suya —si no, una crew llena lo dejaría sin ninguna—. Cuenta como salir: los 7 días corren desde ahora.
 */
function cambiarse(o, yo, cc, k, quien, por, ahora) {
  if (yo.crew === cc.id) return mal('ya_en_crew', 409);
  if (yo.rol === 'lider') return mal('lider_pasa_primero', 409);
  const e = espera(o, k, ahora);
  if (e) return mal('espera', 409, { faltan_ms: e });
  if (cuantos(o, cc.id) >= CREW_MAX) return mal('llena', 409, { max: CREW_MAX });
  const vieja = crewDe(o, yo.crew);
  o.state.storage.transactionSync(() => {
    o.sql.exec('DELETE FROM crew_miembros WHERE k = ?', k);
    o.sql.exec('INSERT OR REPLACE INTO crew_salidas (k, t) VALUES (?, ?)', k, ahora);
    if (vieja) {
      o.sql.exec('UPDATE crews SET t = ? WHERE id = ?', ahora, vieja.id);
      sacarDeReps(o, vieja, k);
      anotar(o, vieja.id, 'se_cambio', k, cc.id);
    }
  });
  if (vieja) {
    for (const m of mandan(o, vieja.id)) {
      avisar(o, m, 'crew-sefue:' + vieja.id + ':' + k, nombreDe(o, k) + ' se fue a ' + cc.nombre, 'Dejó ' + vieja.nombre + ' por una invitación.',
        '#/crew/' + encodeURIComponent(vieja.id));
    }
  }
  return Object.assign(entrar(o, cc, k, quien, por, ahora, true), { dejo: vieja ? vieja.nombre : '' });
}

function sacarDeReps(o, c, k) {
  let reps = [];
  try { reps = JSON.parse(c.reps || '[]'); } catch (e) { reps = []; }
  if (reps.includes(k)) o.sql.exec('UPDATE crews SET reps = ? WHERE id = ?', JSON.stringify(reps.filter((x) => x !== k)), c.id);
}

/** Cerrar una crew: la gente queda libre (sin espera: no eligieron irse). `aviso`: `[título, cuerpo]` para todos —la
 *  de la primera semana lo trae, porque al líder también le llega—; sin él, a todos menos a quien la cerró. */
function borrar(o, c, por, ahora, aviso = null) {
  // 🔑 las cuentas ANTES de borrar: `idDe()` las busca en `crew_miembros`, y después del DELETE ya no están —hasta el
  // 19/10/2026 el «se cerró» le llegaba sólo a quien la página conocía por otro lado—
  const gente = filas(o, 'SELECT k FROM crew_miembros WHERE crew = ?', c.id).map((r) => [r.k, idDe(o, r.k)]);
  o.state.storage.transactionSync(() => {
    // 💸 el logo pagado que nadie llegó a revisar vuelve a quien lo pagó (31/12/2026: al cerrar se perdían los 1.000)
    devolverLogo(o, crewDe(o, c.id), ahora);
    // 🗑️ sus logos, a la basura: si no, quedaban en R2 para siempre, públicos —también uno que nadie revisó—
    tirar(o, [c.logo, c.logo_pend]);
    o.sql.exec('DELETE FROM crew_miembros WHERE crew = ?', c.id);
    o.sql.exec('DELETE FROM crew_inv WHERE crew = ?', c.id);
    o.sql.exec('DELETE FROM crew_ped WHERE crew = ?', c.id);
    o.sql.exec('DELETE FROM crew_links WHERE crew = ?', c.id);
    o.sql.exec('DELETE FROM crew_meritos WHERE crew = ?', c.id);
    o.sql.exec('DELETE FROM crews WHERE id = ?', c.id);
    anotar(o, c.id, 'cerrada', '', por);
  });
  for (const [g, q] of gente) {
    if (!q || (!aviso && g === por)) continue;
    if (aviso) o.aBandeja(q, 'crew-prueba:' + c.id, 'crew', aviso[0], aviso[1], '#/cuenta/crew', '', ahora);
    else o.aBandeja(q, 'crew-cerrada:' + c.id, 'crew', c.nombre + ' se cerró', 'Puedes entrar a otra crew cuando quieras.', '#/cuenta/crew', '', ahora);
  }
  return { ok: true, cerrada: true };
}

/**
 * 🆕 EL RELANZAMIENTO DE LAS CREWS (Dlx, 29/10/2026: «Dale con todo»): cerrar varias de una vez —las sembradas el 19/10
 * de un evento viejo que nadie usaba— y avisarle a su gente con el texto del relanzamiento (`{nombre}`, el de su crew).
 * La gente queda libre sin espera, como en cualquier cierre (`borrar()`). Lo manda el ciclo, con su clave.
 * `{ids: [...], aviso: [titulo, cuerpo]}` → `{ok, cerradas, no}`.
 */
export function crewsCerrar(o, d) {
  const ids = d && Array.isArray(d.ids) ? d.ids : null;
  const av = d && Array.isArray(d.aviso) ? d.aviso : null;
  if (!ids || !ids.length || ids.length > 60 || !ids.every((x) => typeof x === 'string' && x.length <= 40)
      || !av || av.length !== 2 || !av.every((x) => typeof x === 'string' && x.length > 0 && x.length <= 300)) return mal('datos');
  const ahora = Date.now(), cerradas = [], no = [];
  for (const id of ids) {
    const c = crewDe(o, id);
    if (!c) { no.push(id); continue; }
    borrar(o, c, 'dueño', ahora, av.map((x) => x.split('{nombre}').join(c.nombre)));
    cerradas.push(c.id);
  }
  return { ok: true, cerradas, no };
}

/**
 * 🔒 Lo del dueño (Dlx, desde el Dashboard): elegir el líder de una crew —lo que pidió para las 34 de hoy—, cambiarle
 * el nombre o cerrarla. Sin los límites de la gente (ni los 30 días del nombre ni el rol).
 */
export function crewDueno(o, d) {
  const c = crewDe(o, String(d.crew || ''));
  if (!c) return mal('no_existe', 404);
  const ahora = Date.now();
  if (d.que === 'lider') {
    const el = miembroDe(o, String(d.a || ''));
    if (!el || el.crew !== c.id) return mal('no_esta', 404);
    o.state.storage.transactionSync(() => {
      o.sql.exec("UPDATE crew_miembros SET rol = 'colider' WHERE crew = ? AND rol = 'lider'", c.id);
      o.sql.exec("UPDATE crew_miembros SET rol = 'lider' WHERE k = ?", el.k);
      anotar(o, c.id, 'lider', el.k, 'dueño');
    });
    return { ok: true };
  }
  if (d.que === 'nombre') {
    const nombre = nombreCrew(d.nombre);
    if (!nombre) return mal('nombre');
    if (fila(o, 'SELECT id FROM crews WHERE norm = ? AND id != ?', normCrew(nombre), c.id)) return mal('nombre_usado', 409);
    o.sql.exec('UPDATE crews SET nombre = ?, norm = ?, t = ? WHERE id = ?', nombre, normCrew(nombre), ahora, c.id);
    anotar(o, c.id, 'nombre', nombre, 'dueño');
    return { ok: true };
  }
  if (d.que === 'borrar') return borrar(o, c, 'dueño', ahora);
  if (d.que === 'carta') return revisarCarta(o, c, d, ahora);
  if (d.que === 'logo') {
    // 🛡️ como los fondos, pero SOBRE EL LOGO QUE SE VIO (`d.url`): aprobar o descartar el que espera, o quitar el que se
    // ve. Si mientras se miraba el Líder subió otro, no se aprueba algo que nadie vio ni se descarta lo que no se eligió
    // (la revisión del 19/10/2026): contesta `cambio` y el Dashboard pide recargar. A su Líder le llega a la campana
    const lid = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND rol = 'lider'", c.id);
    const url = '#/crew/' + encodeURIComponent(c.id);
    const motivo = String(d.motivo || '').slice(0, 120);
    const u = String(d.url || '');
    const esPend = !!c.logo_pend && u === c.logo_pend, esVisto = !!c.logo && u === c.logo;
    if (d.si) {
      if (!esPend) return mal('cambio', 409);
      // aprobado por una persona: no va a «lo que aprobó el filtro» (`logo_t` en 0)
      o.sql.exec("UPDATE crews SET logo = logo_pend, logo_pend = '', logo_t = 0, logo_pend_t = 0, logo_pago = 0, logo_pago_q = '', t = ? WHERE id = ?",
        ahora, c.id);
      anotar(o, c.id, 'logo_si', '', 'dueño');
      if (lid) avisar(o, lid.k, 'crew-logo:' + c.id, '🖼️ El logo de ' + c.nombre + ' ya se ve', 'Lo aprobamos.', url);
      return { ok: true, viejos: c.logo ? [c.logo] : [] };
    }
    if (!esPend && !esVisto) return mal('cambio', 409);
    // 💸 el que esperaba revisión y no se aprobó no se vio nunca: lo que se pagó vuelve. El que ya se veía, no
    if (esPend) devolverLogo(o, c, ahora);
    o.sql.exec(esPend ? "UPDATE crews SET logo_pend = '', logo_pend_t = 0, t = ? WHERE id = ?" : "UPDATE crews SET logo = '', logo_t = 0, t = ? WHERE id = ?",
      ahora, c.id);
    anotar(o, c.id, esPend ? 'logo_no' : 'logo_quitado', motivo, 'dueño');
    if (lid) {
      avisar(o, lid.k, 'crew-logo:' + c.id, '🖼️ El logo de ' + c.nombre + (esPend ? ' no se aprobó' : ' se quitó'),
        (motivo ? motivo + '. ' : '') + (esPend && c.logo_pago ? 'Te devolvimos los ' + c.logo_pago + ' Puntos de Tienda. ' : '')
        + 'Subí otro desde la página de la crew.', url);
    }
    return { ok: true, viejos: [u] };
  }
  return mal('que');
}

/** Para el Dashboard: los logos que esperan revisión y los que el filtro aprobó en los últimos 3 días (con «Quitar»). */
export function crewLogosDueno(o) {
  const desde = Date.now() - 3 * DIA;
  return {
    pend: filas(o, "SELECT id, nombre, logo_pend AS url, logo_pend_t AS t FROM crews WHERE logo_pend != '' ORDER BY logo_pend_t"),
    vistos: filas(o, "SELECT id, nombre, logo AS url, logo_t AS t FROM crews WHERE logo LIKE 'https:%' AND logo_t > ? ORDER BY logo_t DESC", desde),
  };
}

/**
 * 🌱 LAS 34 DE HOY, UNA VEZ (lo manda el ciclo con su clave: `crews_vivas.py --sembrar`). Cada una con su gente, por
 * su clave; el líder, el primero de la lista hasta que Dlx elija. Sólo agrega: una crew que ya existe no se toca, y
 * alguien que ya está en otra no se mueve. Marcadas como oficiales (las armó la Liga).
 */
export function sembrar(o, d) {
  if (!d || !Array.isArray(d.crews) || d.crews.length > 200) return mal('datos');
  const ahora = Date.now();
  let nuevas = 0, gente = 0;
  for (const x of d.crews) {
    const id = String((x && x.id) || '');
    const nombre = nombreCrew((x && x.nombre) || id) || id;
    if (!id || id.length > 40 || !Array.isArray(x.gente) || crewDe(o, id)) continue;
    if (fila(o, 'SELECT id FROM crews WHERE norm = ?', normCrew(nombre))) continue;
    const ks = x.gente.map(String).filter((k) => k && k.length <= 60 && !miembroDe(o, k)).slice(0, CREW_MAX);
    if (!ks.length) continue;
    o.state.storage.transactionSync(() => {
      o.sql.exec('INSERT INTO crews (id, nombre, norm, sigla, entrada, reps, oficial, creada, por, nombre_t, t) ' +
        "VALUES (?, ?, ?, ?, 'pedido', '[]', 1, ?, 'liga', 0, ?)", id, nombre, normCrew(nombre), siglaCrew(x.sigla) || '', ahora, ahora);
      ks.forEach((k, i) => {
        o.sql.exec('INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, ?, ?, ?, ?)', k, id, i ? 'miembro' : 'lider', '', ahora);
      });
      anotar(o, id, 'sembrada', '', 'liga');
    });
    nuevas += 1;
    gente += ks.length;
  }
  return { ok: true, nuevas, gente };
}

/**
 * 🔤 LAS SIGLAS QUE PONE LA LIGA (Dlx, 13/11/2026: «KWS para Knowledge Sombrío… Follombia debería ser FLB»): las manda
 * el ciclo con su clave, desde `datos/crews_siglas.json` (`bot/crews_vivas.py`). Cada una dice qué sigla tenía (`antes`):
 * si ya no es esa —porque se aplicó, o porque el Líder la cambió después— no se toca. Así el archivo puede quedarse para
 * siempre sin pisar nada. Gratis: lo decide la Liga, no el Líder.
 */
export function crewsSiglas(o, d) {
  if (!d || !Array.isArray(d.siglas) || d.siglas.length > 100) return mal('datos');
  const ahora = Date.now();
  const hechas = [], no = [];
  for (const x of d.siglas) {
    const c = x ? crewDe(o, String(x.id || '')) : null;
    const sigla = siglaCrew(x && x.sigla, true);
    const antes = siglaCrew(x && x.antes);
    if (!c || sigla === null || antes === null || (c.sigla || '') !== antes || c.sigla === sigla) {
      no.push(String((x && x.id) || ''));
      continue;
    }
    o.sql.exec('UPDATE crews SET sigla = ?, logo = ?, t = ? WHERE id = ?', sigla, c.logo ? conSigla(c.logo, sigla) : '', ahora, c.id);
    anotar(o, c.id, 'sigla', sigla, 'liga');
    hechas.push(c.id);
  }
  return { ok: true, hechas, no };
}

/**
 * 🪪 LOS QUE NO ESTÁN VERIFICADOS, ADENTRO DE UNA CREW (19/10/2026). Las 34 de antes se sembraron con la lista de Dlx y
 * 41 de sus 101 no son Miembros de DRA; crear y entrar ya lo piden (`personaDe()`), así que Dlx: «darles 7 días pero
 * mencionarles en el sv más activo que están». El ciclo manda quiénes (`bot/crews_verificar.py`, con la regla del
 * portón: `verificados.pasa()`) y acá:
 *  - al que aparece por primera vez, 7 días (`pend`): mientras tanto no cuenta para el ranking ni el tier de su crew;
 *  - el que ya no aparece se verificó: queda, y se borra la marca;
 *  - el Líder sin verificar pasa a Colíder y manda el primero verificado (por rol y antigüedad);
 *  - lo que falta mencionar (`pend_av = 0`) vuelve en `anunciar`, para que el objeto lo diga en el chat de su servidor.
 * Sacar a los vencidos lo hace `crewVencer()`, cada hora. ⚠️ El seguro: si la lista trae a más de `PEND_TOPE` de todos,
 * algo se rompió del lado del ciclo (un padrón a medias) y no se toca nada.
 */
export function crewVerificar(o, d, ahora = Date.now()) {
  // ↩️ a mano (`python bot/crews_verificar.py --volver`): quien salió por cambiarse el nombre, de vuelta
  if (d && Array.isArray(d.volver)) return { ok: true, volvieron: crewVolver(o, d.volver.slice(0, 10), ahora), anunciar: [] };
  if (!d || !Array.isArray(d.sin) || d.sin.length > 2000) return mal('datos');
  // 🔀 primero los que cambiaron de nombre: con la clave vieja, abajo quedarían «sin verificar»
  const mudados = crewRenombrar(o, Array.isArray(d.mudan) ? d.mudan.slice(0, 200) : []);
  const sin = new Map();
  for (const x of d.sin) {
    const k = String((x && x.k) || '');
    if (!k || k.length > 60) continue;
    sin.set(k, { id: /^[0-9]{5,25}$/.test(String(x.id || '')) ? String(x.id) : '', sv: String(x.sv || '').slice(0, 12),
      n: String(x.n || '').slice(0, 40) });
  }
  crewVencer(o, ahora);
  const todos = filas(o, 'SELECT k, crew, rol, pend FROM crew_miembros');
  const cuantosSin = todos.filter((m) => sin.has(m.k)).length;
  if (todos.length && cuantosSin > todos.length * PEND_TOPE) return mal('demasiados', 409, { sin: cuantosSin, de: todos.length });
  let marcados = 0, verificados = 0;
  const lideres = [];
  o.state.storage.transactionSync(() => {
    for (const m of todos) {
      if (sin.has(m.k) && !m.pend) {
        o.sql.exec('UPDATE crew_miembros SET pend = ?, pend_av = 0 WHERE k = ?', ahora + PEND_MS, m.k);
        anotar(o, m.crew, 'sin_verificar', m.k, 'liga');
        marcados += 1;
      } else if (!sin.has(m.k) && m.pend) {
        o.sql.exec('UPDATE crew_miembros SET pend = 0, pend_av = 0 WHERE k = ?', m.k);
        anotar(o, m.crew, 'verifico', m.k, 'liga');
        verificados += 1;
      }
    }
    for (const l of filas(o, "SELECT k, crew FROM crew_miembros WHERE rol = 'lider' AND pend > 0")) {
      const sig = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND pend = 0 ORDER BY CASE rol WHEN 'colider' THEN 0 " +
        "WHEN 'veterano' THEN 1 ELSE 2 END, desde, rowid LIMIT 1", l.crew);
      if (!sig) continue;
      o.sql.exec("UPDATE crew_miembros SET rol = 'colider' WHERE k = ?", l.k);
      o.sql.exec("UPDATE crew_miembros SET rol = 'lider' WHERE k = ?", sig.k);
      anotar(o, l.crew, 'lider', sig.k, 'liga');
      lideres.push([l.crew, sig.k, l.k]);
    }
  });
  for (const [cid, nuevo, viejo] of lideres) {
    const c = crewDe(o, cid);
    if (c) {
      avisar(o, nuevo, 'crew-lider:' + cid, '👑 Ahora eres Líder de ' + c.nombre,
        nombreDe(o, viejo) + ' todavía no se verificó en DRA: la crew queda a tu cargo.', '#/crew/' + encodeURIComponent(cid));
    }
  }
  const anunciar = filas(o, 'SELECT m.k, m.pend, c.nombre FROM crew_miembros m JOIN crews c ON c.id = m.crew ' +
    'WHERE m.pend > 0 AND m.pend_av = 0').map((r) => Object.assign({ n: r.k, id: '', sv: '' }, sin.get(r.k) || {},
    { k: r.k, crew: r.nombre, hasta: r.pend }));
  return { ok: true, sin: cuantosSin, de: todos.length, marcados, verificados, lideres: lideres.length, mudados, anunciar };
}

/** `[vieja, nueva, id]` bien formado, o null. */
function parNombre(x) {
  const [v, n, id] = Array.isArray(x) ? x.map((y) => String(y || '')) : [];
  return v && n && v !== n && v.length <= 60 && n.length <= 60 ? { v, n, id: /^[0-9]{5,25}$/.test(id || '') ? id : '' } : null;
}

/**
 * 🔀 QUIEN CAMBIÓ DE NOMBRE SIGUE EN SU CREW (31/12/2026). Todo lo de acá va con la clave del nombre, y un renombre la
 * cambia: la fila vieja quedaba «sin verificar», la crew pasaba a otro y a los 7 días salía (dos personas, el 22/12). El
 * ciclo manda quiénes (`renombres()` de bot/crews_verificar.py) y todo lo suyo pasa a la clave nueva: el lugar, el rol, los
 * representantes, los pedidos, los premios sin reclamar y el historial.
 * ⚠️ Si la fila tiene una cuenta y no es la de la persona nueva, no se toca: un alias mal puesto no le da la crew a otro.
 */
export function crewRenombrar(o, pares) {
  let n = 0;
  for (const x of pares) {
    const p = parNombre(x);
    if (!p) continue;
    const m = miembroDe(o, p.v);
    if (!m || miembroDe(o, p.n) || (m.quien && p.id && m.quien !== p.id)) continue;
    o.state.storage.transactionSync(() => {
      o.sql.exec('UPDATE crew_miembros SET k = ? WHERE k = ?', p.n, p.v);
      const c = crewDe(o, m.crew);
      let reps = [];
      try { reps = JSON.parse((c && c.reps) || '[]'); } catch (e) { reps = []; }
      if (reps.includes(p.v)) o.sql.exec('UPDATE crews SET reps = ? WHERE id = ?', JSON.stringify(reps.map((r) => (r === p.v ? p.n : r))), m.crew);
      // `OR IGNORE` y después borrar: donde la clave nueva ya tenía lo suyo, queda lo suyo
      for (const [t, col] of DE_ALGUIEN) {
        o.sql.exec('UPDATE OR IGNORE ' + t + ' SET ' + col + ' = ? WHERE ' + col + ' = ?', p.n, p.v);
        o.sql.exec('DELETE FROM ' + t + ' WHERE ' + col + ' = ?', p.v);
      }
      // 🖼️ la imagen de su tarjeta de crew está guardada con la clave vieja: se dibuja de nuevo
      o.sql.exec('DELETE FROM crew_img WHERE k = ?', p.v);
    });
    n += 1;
  }
  return n;
}

/** las columnas de crews que guardan la clave de una persona (menos `crew_miembros.k` y `crew_img.k`, que van aparte) */
const DE_ALGUIEN = [['crew_prefs', 'k'], ['crew_inv', 'k'], ['crew_inv', 'de'], ['crew_ped', 'k'], ['crew_salidas', 'k'], ['crew_links', 'por'],
  ['crew_log', 'k'], ['crew_log', 'por'], ['crew_respeto', 'de'], ['crew_respeto', 'a'], ['crew_empuje', 'de'], ['crew_empuje', 'a'],
  ['crew_premios', 'k'], ['crew_premios', 'con']];

/**
 * ↩️ Quien salió por eso antes de este arreglo, de vuelta a su crew: sólo si salió «sin verificar» en los últimos 30 días, no
 * está en ninguna, y la suya sigue y tiene lugar. ⚠️ Si era el Líder vuelve de Colíder: el que manda hoy no pierde su lugar
 * sin que nadie se lo diga. Devuelve los nombres de las crews.
 */
function crewVolver(o, pares, ahora) {
  const out = [];
  for (const x of pares) {
    const p = parNombre(x);
    if (!p || miembroDe(o, p.n) || miembroDe(o, p.v)) continue;
    const s = fila(o, "SELECT crew, t FROM crew_log WHERE que = 'salio_sin_verificar' AND k = ? AND t > ? ORDER BY t DESC LIMIT 1", p.v, ahora - 30 * DIA);
    const c = s && crewDe(o, s.crew);
    if (!c || cuantos(o, c.id) >= CREW_MAX) continue;
    const marca = fila(o, "SELECT t FROM crew_log WHERE crew = ? AND que = 'sin_verificar' AND k = ? ORDER BY t DESC LIMIT 1", c.id, p.v);
    // al Líder sin verificar se le sacó la crew en el mismo momento en que se lo marcó
    const mandaba = marca && fila(o, "SELECT id FROM crew_log WHERE crew = ? AND que = 'lider' AND por = 'liga' AND t BETWEEN ? AND ?", c.id, marca.t - 5000, marca.t + 5000);
    const entro = fila(o, 'SELECT MIN(t) AS t FROM crew_log WHERE crew = ? AND k = ? AND t < ?', c.id, p.v, marca ? marca.t : s.t);
    o.state.storage.transactionSync(() => {
      o.sql.exec('INSERT INTO crew_miembros (k, crew, rol, quien, desde) VALUES (?, ?, ?, ?, ?)', p.n, c.id, mandaba ? 'colider' : 'miembro', p.id,
        (entro && entro.t) || c.creada);
      for (const [t, col] of DE_ALGUIEN) {
        o.sql.exec('UPDATE OR IGNORE ' + t + ' SET ' + col + ' = ? WHERE ' + col + ' = ?', p.n, p.v);
        o.sql.exec('DELETE FROM ' + t + ' WHERE ' + col + ' = ?', p.v);
      }
      anotar(o, c.id, 'entro', p.n, 'liga');
    });
    out.push(c.nombre);
  }
  return out;
}

/**
 * 🏆 El cierre de la semana de los tiers, a la campana de la gente de cada crew que cambió (19/10/2026, Dlx: «me gusta
 * todo», a que el primer cierre pasaba en silencio). `d`: `{sem, nombres, tarjeta, cambios: [[crew, de, a]]}`, del
 * ciclo (`bot/crews_tiers.py`). Una vez por crew y semana: la clave del aviso lleva la semana.
 */
export function crewTiersAvisar(o, d) {
  if (!d || !Array.isArray(d.cambios) || d.cambios.length > 200 || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.sem || ''))) return mal('datos');
  const nombres = Array.isArray(d.nombres) ? d.nombres.map((x) => String(x).slice(0, 20)) : [];
  let avisados = 0;
  for (const x of d.cambios) {
    const [cid, de, a] = Array.isArray(x) ? x : [];
    const c = crewDe(o, String(cid || ''));
    if (!c || !Number.isInteger(de) || !Number.isInteger(a) || de === a) continue;
    const tn = nombres[a] || 'otro tier';
    const sube = a > de;
    const titulo = sube ? '🏆 ' + c.nombre + ' sube a ' + tn : '📉 ' + c.nombre + ' baja a ' + tn;
    // 🃏 lo que ese tier le abre a la tarjeta de crew: sale del catálogo
    const abre = sube && cartaOn(o) ? CC.abreTier(a).map((n) => n.replace(': ', ' ').toLowerCase()).join(', ') : '';
    const cuerpo = sube ? (abre ? 'Abrieron para su tarjeta: ' + abre + '. ' : '') + 'Lo que sumaron la semana pasada los subió.'
      : 'La semana pasada no alcanzó: esta semana pueden volver a subir.';
    for (const m of filas(o, 'SELECT k FROM crew_miembros WHERE crew = ? AND pend = 0', c.id)) {
      avisar(o, m.k, 'crew-tier:' + c.id + ':' + d.sem, titulo, cuerpo, '#/crew/' + encodeURIComponent(c.id));
      avisados += 1;
    }
  }
  // 🎁 y los premios de esa semana (el cofre y el dúo), con el mismo pedido: los dos salen del mismo cierre
  const premios = d.premios !== undefined ? premiosSemana(o, String(d.sem), d.premios) : 0;
  // 🃏 y los méritos de cada una, que abren cosas de la tarjeta y del escudo
  return Object.assign({ ok: true, avisados, premios }, d.meritos !== undefined ? { meritos: anotarMeritos(o, d.meritos) } : {});
}

/**
 * 📊 Los números de las crews para el Dashboard (19/10/2026, Dlx: «me gusta todo», a «para saber en dos semanas qué
 * sirve antes de tocar nada más»): lo de los últimos 7 días contra los 7 de antes, del registro de cada crew
 * (`crew_log`, 120 días), y cómo están hoy. Sin nombres de nadie: sólo cuántos. Qué es cada cosa lo dice el
 * Dashboard (`CREW_NUM` de web/src/dashboard.jsx).
 */
export function crewNumeros(o, ahora = Date.now()) {
  const cuenta = (a, b) => {
    const out = {};
    for (const r of filas(o, 'SELECT que, COUNT(*) AS n FROM crew_log WHERE t >= ? AND t < ? GROUP BY que', a, b)) out[r.que] = Number(r.n) || 0;
    return out;
  };
  const ya = (q) => fila(o, q).n;
  return {
    semana: cuenta(ahora - 7 * DIA, ahora + 1), antes: cuenta(ahora - 14 * DIA, ahora - 7 * DIA),
    hoy: {
      crews: ya('SELECT COUNT(*) AS n FROM crews'), de_la_gente: ya('SELECT COUNT(*) AS n FROM crews WHERE oficial = 0'),
      gente: ya('SELECT COUNT(*) AS n FROM crew_miembros'), sin_verificar: ya('SELECT COUNT(*) AS n FROM crew_miembros WHERE pend > 0'),
      links: fila(o, 'SELECT COUNT(*) AS n FROM crew_links WHERE vence > ? AND (max = 0 OR usos < max)', ahora).n,
    },
  };
}

/** 🪪 Los ya mencionados en el chat de su servidor, para no volver a mencionarlos. */
export function crewVerificarAnunciados(o, ks) {
  for (const k of ks || []) o.sql.exec('UPDATE crew_miembros SET pend_av = 1 WHERE k = ? AND pend > 0', String(k));
}

/** 🗑️ Anotar logos que ya no se usan (vacíos afuera). Los borra de R2 quien puede esperar: `crewBasura()`. */
function tirar(o, urls) {
  // sólo lo que vive en R2: un escudo armado (`esc:…`) no es un archivo
  for (const u of urls || []) if (u && /^https:/.test(u)) o.sql.exec('INSERT OR IGNORE INTO crew_basura (url, t) VALUES (?, ?)', u, Date.now());
}

/** Los logos para borrar de R2 (hasta `n`), y `crewBasuraLista()` para darlos por borrados. Los llama el objeto
 *  (`vaciarBasuraCrews()` de avisos.js) después de cada acción y en el vigía. */
export function crewBasura(o, n = 50) {
  return filas(o, 'SELECT url FROM crew_basura ORDER BY t LIMIT ?', n).map((r) => r.url);
}
export function crewBasuraLista(o, urls) {
  for (const u of urls || []) o.sql.exec('DELETE FROM crew_basura WHERE url = ?', u);
}

/** 🧹 Lo vencido: invitaciones y pedidos de más de una semana, y esperas cumplidas. Lo llama el vigía. */
export function crewLimpiar(o) {
  const ahora = Date.now();
  crewVencer(o, ahora);
  o.sql.exec('DELETE FROM crew_inv WHERE t < ?', ahora - VENCE_MS);
  o.sql.exec('DELETE FROM crew_ped WHERE t < ?', ahora - VENCE_MS);
  o.sql.exec('DELETE FROM crew_salidas WHERE t < ?', ahora - ESPERA_MS);
  o.sql.exec('DELETE FROM crew_links WHERE vence < ?', ahora);
  o.sql.exec('DELETE FROM crew_log WHERE t < ?', ahora - 120 * DIA);
  // 🎁 lo de las semanas viejas: el respeto y los empujones viven una semana en la página; los premios, lo que dura
  // reclamarlos y un poco más (para que el Dashboard cuente lo cobrado)
  o.sql.exec('DELETE FROM crew_respeto WHERE t < ?', ahora - 21 * DIA);
  o.sql.exec('DELETE FROM crew_empuje WHERE t < ?', ahora - 14 * DIA);
  o.sql.exec('DELETE FROM crew_premios WHERE t < ?', ahora - PREMIO_MS - 30 * DIA);
}

/** Para `olvidar()` y `mudarCuenta()`: un perfil fuera de todo lo de crews (no la crew en sí). */
export function crewOlvidar(o, k) {
  if (!k) return;
  const m = miembroDe(o, k);
  if (m && m.rol === 'lider') {
    // la crew no queda sin cabeza: el colíder más viejo, o el más viejo de todos
    const sig = fila(o, "SELECT k FROM crew_miembros WHERE crew = ? AND k != ? ORDER BY CASE rol WHEN 'colider' THEN 0 " +
      "WHEN 'veterano' THEN 1 ELSE 2 END, desde LIMIT 1", m.crew, k);
    if (sig) o.sql.exec("UPDATE crew_miembros SET rol = 'lider' WHERE k = ?", sig.k);
    else {
      const c = crewDe(o, m.crew);
      if (c) tirar(o, [c.logo, c.logo_pend]);
      o.sql.exec('DELETE FROM crews WHERE id = ?', m.crew);
      o.sql.exec('DELETE FROM crew_meritos WHERE crew = ?', m.crew);
      o.sql.exec('DELETE FROM crew_inv WHERE crew = ?', m.crew);
    }
  }
  o.sql.exec('DELETE FROM crew_miembros WHERE k = ?', k);
  o.sql.exec('DELETE FROM crew_inv WHERE k = ? OR de = ?', k, k);
  o.sql.exec('DELETE FROM crew_ped WHERE k = ?', k);
  o.sql.exec('DELETE FROM crew_salidas WHERE k = ?', k);
  o.sql.exec('DELETE FROM crew_prefs WHERE k = ?', k);
  o.sql.exec('DELETE FROM crew_respeto WHERE de = ? OR a = ?', k, k);
  o.sql.exec('DELETE FROM crew_empuje WHERE de = ? OR a = ?', k, k);
  o.sql.exec('DELETE FROM crew_premios WHERE k = ?', k);
}

/** Para `mudarCuenta()`: la cuenta nueva es otra persona en Discord, pero el perfil es el mismo: se anota el ID nuevo. */
export function crewMudar(o, viejo, nuevo) {
  o.sql.exec('UPDATE crew_miembros SET quien = ? WHERE quien = ?', nuevo, viejo);
  o.sql.exec('UPDATE crew_ped SET quien = ? WHERE quien = ?', nuevo, viejo);
}
