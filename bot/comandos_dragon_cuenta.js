// 🐉 LOS COMANDOS DE TU CUENTA EN EL ESTILO DEL DRAGÓN (27/12/2026): /apodo, /foto, /verificar, /vincular, /notify, /website y
// /borrar-mis-datos. Dlx vio los dibujos y dijo «Sí, me gustan». El Worker lee y decide; acá sólo se arma el mensaje.
//
// ⚠️ Los siete son sólo para quien los pide: por eso salen ya con `EFIMERO` (`DR.panel()` no lo pone).
// ⚠️ Los errores de verdad (Discord o R2 no contestan) siguen siendo el recuadro chico de `V.avisoMsg()`.
import * as V from './vista.js';
import * as DR from './dragon.js';
import * as AP from './apodo.js';
import { PAISES, bandera } from './verificar_dc.js';

export const COLOR = { apodo: 0xFF6A2B, foto: 0xC2185B, cuenta: 0xE41373, avisos: 0xB23AD6, web: 0x6A35FF };
//: lo que tiene que estar subido (lo mira la prueba)
export const IMAGENES = ['p_apodo', 't_apodo', 'c_apodo', 'p_foto', 't_foto', 't_fotoya', 'c_foto', 'p_verificate', 't_verificate', 't_falta',
  't_poco', 't_completo', 't_verificado', 'c_verificate', 'p_regreso', 't_vincular', 't_vinculada', 'c_regreso', 'p_campana', 't_campana',
  'c_campana', 'p_web', 't_web', 'c_quienes', 't_borrar'];
export const ICONOS = ['n1', 'n2', 'tilde_v', 'candado', 'gafete', 'estrella_p', 'link', 'huevo_m', 'campana_p', 'web', 'basura', 'diario_b'];

const LIGA = V.PAGINAS + '/freestyle-rap';
const soloTu = (m) => Object.assign(m, { flags: V.V2 | V.EFIMERO });
/** El texto con la cara de la persona al costado, si hay. */
const conCara = (txt, cara) => V.seccion(txt, V.mini(cara));
const cod = (s) => '`' + (String(s || '').replace(/`/g, 'ˋ') || '(sin apodo)') + '`';

// ── 🏷️ /apodo ────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * `{sv, actual, base, p, rige, porque, hecho, uid}`: el servidor, el apodo de hoy, el nombre solo, las piezas
 * (`AP.piezasDe()`, o null), el estilo que rige y por qué, lo que se acaba de hacer y de quién es el menú. Pura
 */
export function apodoMsg(o) {
  const { p, base, rige } = o;
  const nombre = (AP.ESTILOS.find((e) => e[0] === rige) || [])[1] || '';
  // sin piezas (alguien nuevo) los seis saldrían iguales: se muestra el ejemplo de cada estilo con su nombre
  const sale = (n) => (p ? AP.armar(n, base, p) : n === AP.SOLO_NOMBRE ? base
    : String((AP.ESTILOS.find((e) => e[0] === n) || [])[2] || '').replace(/[^|]+$/, ' ' + (base || 'Tú')));
  const espera = (n) => !p && n !== AP.SOLO_NOMBRE;
  const lineas = AP.ESTILOS.map(([n, t]) => `${n === rige ? '▶' : '·'} **${n}** · ${t} — ${cod(sale(n))}` + (espera(n) ? ' *(cuando compitas)*'
    : n !== AP.SOLO_NOMBRE && !AP.adelante(n, p) ? ' *(te falta esa pieza)*' : ''));
  if (!p) lineas.push('-# Todavía no tienes número, crew ni rango: hoy cualquier estilo te deja ' + cod(base) + '. Las piezas llegan cuando compitas.');
  return soloTu(DR.panel(COLOR.apodo, [DR.im('p_apodo', 'Cómo te llamas'), DR.titulo('apodo', 'Elige tu estilo'),
    V.T(`En **${o.sv}** hoy eres ${cod(o.actual)}\n-# Va con el estilo **${rige}** · ${nombre} (${o.porque}). Vale para todos los servidores de la Liga.`),
    o.hecho ? V.T(o.hecho) : null, V.T(lineas.join('\n')),
    V.fila({ type: 3, custom_id: 'apo:x:x:' + o.uid, placeholder: 'Cambiar de estilo', min_values: 1, max_values: 1,
      options: AP.ESTILOS.map(([n, t]) => ({ label: `${n} · ${t}`, value: String(n), default: n === rige,
        description: String((sale(n) || '(sin apodo)') + (espera(n) ? ' (cuando compitas)' : '')).slice(0, 100) })) }),
    DR.im('c_apodo')]));
}

// ── 📸 /foto ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * `{paso, cara, hasta, temporada, error}`. `paso`: `libre` (guardada y se puede cambiar; `hasta`, la fecha en palabras o ''),
 * `lista` (guardada: es la de la temporada), `sin_anotar` (guardada, pero no quedó la marca), `usada`, `sin_foto`,
 * `sin_verificar` (está en la Lista) y `fuera` (no está en la Liga). Pura
 */
export function fotoMsg(o) {
  const temp = String(o.temporada || '').toUpperCase(), unos = 'Tus tarjetas salen de nuevo con ella en unos minutos.';
  const premium = DR.fila('estrella_p', 'Con el Premium', 'La cambias cuando quieras: en la página, o con **/foto** en DRA.');
  const arma = (t, que, ...piezas) => soloTu(DR.panel(COLOR.foto, [DR.im('p_foto', 'Tu foto nueva'), DR.titulo(t, que), ...piezas, DR.im('c_foto')]));
  const ya = (...x) => arma('fotoya', 'Ya tienes tu foto', ...x);
  if (o.paso === 'libre') {
    return arma('foto', '¿Así te quieres ver?', conCara('**Tu foto quedó guardada.** ' + unos + '\n' + (o.hasta
      ? 'Hasta el **' + o.hasta + '** puedes cambiarla las veces que quieras.'
      : 'La temporada todavía no arrancó: puedes cambiarla las veces que quieras hasta que empiece.'), o.cara));
  }
  if (o.paso === 'lista') {
    return ya(conCara('**Listo: ésa es tu foto de la ' + temp + '.** ' + unos + '\nQueda **congelada**: aunque cambies la de Discord, tus ' +
      'tarjetas de esta temporada siguen con ésta.', o.cara), premium);
  }
  if (o.paso === 'sin_anotar') {
    return ya(conCara('**Tu foto quedó guardada.** ' + unos + '\n⚠️ Pero no pude anotar que ya usaste tu cambio de la temporada (`' +
      String(o.error || '').slice(0, 60) + '`), así que `/foto` te va a dejar cambiarla de nuevo. Avísale a un admin.', o.cara));
  }
  if (o.paso === 'usada') {
    return ya(conCara('Ya elegiste tu foto de la **' + temp + '**, y va **una por temporada**.\nEs a propósito: así queda guardada la cara ' +
      'que tenías en cada una. Se vuelve a abrir cuando arranque la que sigue.', o.cara), premium);
  }
  if (o.paso === 'sin_foto') {
    return arma('foto', '¿Así te quieres ver?', V.T('No tienes foto puesta en Discord: tu tarjeta va con la **silueta de rapero**.'),
      DR.fila('n1', 'Ponte una foto', 'En tu perfil de Discord: se usa la que tengas puesta.'),
      DR.fila('n2', 'Vuelve aquí', 'Escribe **/foto** otra vez y sale en tus tarjetas.'));
  }
  return arma('falta', 'Te falta una cosa', V.T(o.paso === 'sin_verificar' ? 'La foto se cambia estando **verificado en DRA**.'
    : 'Todavía no estás en la Liga, así que no hay tarjeta donde poner la foto.'),
  DR.fila('candado', 'Verifícate', 'En la página, en un toque. **/verificar** te dice qué te falta.', V.enlace('Verificarme', V.URL_VINCULAR)));
}

// ── ✅ /verificar ────────────────────────────────────────────────────────────────────────────────────────────────────
const PAIS = Object.fromEntries(PAISES.map(([cc, , n]) => [cc, n]));
const FALTA = { reglas: 'aceptar las reglas', pais: 'elegir tu país', paises: 'dejar un solo país' };
/** Lo que le falta HACER a la persona: 'dra', 'reglas', 'pais' o 'paises'. El Miembro no: lo da el bot. Pura */
export function leFalta(dg, pendiente) {
  if (!dg.enDra) return ['dra', 'pais'];
  return [pendiente ? 'reglas' : '', dg.paises.length > 1 ? 'paises' : dg.paises.length ? '' : 'pais'].filter(Boolean);
}
/**
 * `{ya}`: ya está cargado. `{sinMirar, enDra}`: no se pudo mirar DRA (sin el portón o sin el token): quedó anotado.
 * Si no, `{dg, pendiente, revisa, dimos, vuelta}`: el `diagnostico()` (con `rol: true` si se lo acabamos de dar), si no aceptó
 * las reglas, si lo revisa un admin, si el Miembro se lo dimos ahora y cuándo es la próxima vuelta (ms). `cara`, en todos. Pura
 */
export function verificarMsg(o) {
  const arma = (t, que, ...piezas) => soloTu(DR.panel(COLOR.cuenta, [DR.im('p_verificate', 'Verifícate'), DR.titulo(t, que), ...piezas,
    DR.im('c_verificate')]));
  const boton = (label) => V.enlace(label, V.URL_VINCULAR);
  if (o.ya) return arma('verificado', 'Ya estás verificado', conCara('**Ya estás verificado.** Tu tarjeta sale con `/card`.', o.cara));
  if (o.sinMirar) {
    return arma('verificate', 'Entra en un minuto', conCara('**Todavía no tienes tarjeta.** Ya te anoté: si Discord sabe tu país (tu bandera en el ' +
      'apodo o un rol de país), quedas en la Lista en menos de una hora.', o.cara),
    DR.fila('candado', 'Verifícate', (o.enDra ? 'La página te pide' : 'La página te suma a **Discord Rap Español**, te pide') +
      ' tu país y te dice qué te falta.', boton('Verificarme')));
  }
  const { dg } = o, falta = leFalta(dg, o.pendiente), f = (k) => falta.includes(k), uno = dg.paises[0];
  const intro = f('dra') ? 'Todavía no estás en **Discord Rap Español**, el servidor de la Liga. La página hace los dos pasos juntos.'
    : falta.length ? (falta.length > 1 ? 'Te faltan **dos cosas**' : 'Te falta **una cosa**') + ': ' + falta.map((k) => FALTA[k]).join(' y ') + '. El resto lo hace el bot.'
      : o.revisa ? '**Lo tuyo está completo.** Tu caso lo revisa un admin: no hace falta que hagas nada más.'
        : (o.dimos ? '**¡Listo!** Te dimos el rol de **Miembro** en DRA: ya estás verificado. Tu tarjeta sale cuando el bot te cargue, en menos de una hora.'
          : dg.rol ? '**Estás verificado en DRA.** Tu tarjeta sale cuando el bot te cargue: en menos de una hora.'
            : '**Lo tuyo está completo.** El rol de **Miembro** te lo da el bot solo, y con él sale tu tarjeta: en menos de una hora.')
          + (o.vuelta ? '\n-# La próxima vuelta arranca a las <t:' + Math.floor(o.vuelta / 1000) + ':t>.' : '');
  const filas = [
    f('dra') ? DR.fila('candado', 'Entra a DRA', 'Ahí no te encuentro. La página te mete, en un toque.', boton('Entrar'))
      : f('reglas') ? DR.fila('candado', 'Las reglas', 'Te falta **aceptar las reglas de DRA**: Discord te las muestra al abrir el servidor. Después, vuelve a escribir `/verificar`.')
        : DR.fila('tilde_v', 'Estás en DRA', '**Discord Rap Español**, el servidor de la Liga.'),
    f('dra') ? DR.fila('candado', 'Elige tu país', 'Te lo pide la página, en el mismo paso.')
      : f('paises') ? DR.fila('candado', 'Deja un país', 'Tienes **' + dg.paises.length + ' países** en DRA (' + dg.paises.map(bandera).join(' ') + '): deja uno solo y vuelve a escribir `/verificar`.')
        : f('pais') ? DR.fila('candado', 'Elige tu país', 'No encuentro tu **país** en DRA. Elígelo en la página y el bot te pone el rol.', boton('Elegirlo'))
          : DR.fila('tilde_v', 'Tienes tu país', (PAIS[uno] ? '**' + PAIS[uno] + '** ' : '') + bandera(uno)),
    // sin candado cuando falta: no es algo que tenga que hacer la persona
    dg.rol ? DR.fila('tilde_v', 'Eres Miembro', 'Tienes el rol **Miembro** en DRA.')
      : DR.fila('gafete', 'Rol de Miembro', o.revisa ? 'Te lo da un admin cuando revise tu caso.' : 'Te lo da el bot solo' + (falta.length ? ' cuando completes lo de arriba.' : '. No tienes que hacer nada.')),
  ];
  const t = falta.length > 1 ? ['poco', 'Te falta poco'] : falta.length ? ['falta', 'Te falta una cosa']
    : dg.rol && !o.revisa ? ['verificado', 'Ya estás verificado'] : ['completo', 'Lo tuyo está completo'];
  return arma(...t, conCara(intro, o.cara), ...filas,
    f('pais') && !f('dra') ? V.T('-# También puedes elegir tu rol de país en DRA, o poner tu bandera en el apodo, y volver a escribir `/verificar`.') : null,
    f('dra') || f('pais') ? null : V.fila(boton('Síguelo en la página')));
}

// ── 🔗 /vincular ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** `{k, nombre, cara}`: la clave de su perfil ('' = sin vincular), su nombre y su foto. Pura */
export function vincularMsg(o) {
  const arma = (t, que, ...piezas) => soloTu(DR.panel(COLOR.cuenta, [DR.im('p_regreso', 'Aquí sigue tu lugar'), DR.titulo(t, que), ...piezas,
    DR.im('c_regreso')]));
  if (o.k) {
    return arma('vinculada', 'Tu cuenta está lista', conCara('**Tu cuenta ya está vinculada.** En la Liga eres **' + o.nombre + '**: tus premios y ' +
      'tus drops van directo a ti.', o.cara), V.fila(V.enlace('Tu perfil', LIGA + '/r/' + encodeURIComponent(o.k))));
  }
  return arma('vincular', 'Un toque y ya', conCara('Vincula tu cuenta para que tus **premios** y tus **Dragón Drops** sean tuyos.', o.cara),
    DR.fila('link', 'Entra y listo', 'Entras con Discord y la página te suma a **DRA**, el servidor de la Liga.', V.enlace('Vincular', V.URL_VINCULAR)),
    DR.fila('huevo_m', 'Queda guardado', 'Si después te vas de DRA, lo que ganaste **te espera** hasta que vuelvas.'));
}

// ── 🔔 /notify ───────────────────────────────────────────────────────────────────────────────────────────────────────
/**
 * `{lista: [{sv, nombre}], aqui, nombreAqui, elegidos}`: los servidores que se escuchan, el de donde se escribió ('' = ninguno) y
 * lo elegido en el menú (null = todavía nada). La elección viaja en el link de «Activar»: no se guarda. Pura
 */
export function notifyMsg(o) {
  const lista = o.lista.slice(0, V.TOPES.opciones), hay = (sv) => lista.some((x) => x.sv === sv);
  const sel = Array.isArray(o.elegidos) ? o.elegidos.filter(hay) : o.aqui && hay(o.aqui) ? [o.aqui] : [];
  const todos = !sel.length || sel.length >= lista.length;
  return soloTu(DR.panel(COLOR.avisos, [DR.im('p_campana', 'Que no se te pase'), DR.titulo('campana', 'Te aviso al minuto'),
    V.T('Cuando un servidor de la Liga anuncia un evento, te llega un aviso a tu **celular o compu**, aunque tengas Discord cerrado.'),
    DR.fila('campana_p', 'Actívalos', 'Se abre la página y aceptas las notificaciones. Listo.',
      V.enlace('Activar', LIGA + '/avisos/' + (todos ? 'todos' : sel.join(',')), '🔔')),
    V.T('**Elegidos:** ' + (todos ? 'todos los servidores.' : sel.map((sv) => '**' + lista.find((x) => x.sv === sv).nombre + '**').join(', ') + '.')),
    o.aqui && !hay(o.aqui) ? V.T('⚠️ Todavía no se escuchan los eventos de **' + (o.nombreAqui || o.aqui) + '**.') : null,
    lista.length ? V.fila({ type: 3, custom_id: 'ntf:svs', placeholder: 'Elige de qué servidores', min_values: 1, max_values: lista.length,
      options: lista.map((x) => ({ label: String(x.nombre).slice(0, 100), value: x.sv, default: !todos && sel.includes(x.sv) })) }) : null,
    todos ? null : V.fila(V.boton('Todos los servidores', 'ntf:todos')),
    V.T('-# 📱 **En iPhone**, antes: Safari → **Compartir** → **Agregar a inicio**, y abre la Liga desde ese ícono. Se activa una vez en cada ' +
      'dispositivo; si ya lo tenías, **Activar** cambia los servidores.'),
    DR.im('c_campana')]));
}

// ── 🌎 /website ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const websiteMsg = () => soloTu(DR.panel(COLOR.web, [DR.im('p_web', 'Under Legends'), DR.titulo('web', 'Todo está aquí'),
  DR.fila('web', 'Entra', 'Los rankings, el perfil de cada rapero, las llaves, los videos y el calendario.', V.enlace('Abrir la página', LIGA + '/')),
  DR.im('c_quienes')]));

// ── 🟥 /borrar-mis-datos ─────────────────────────────────────────────────────────────────────────────────────────────
// Rojo, sin portada y sin cola, a propósito: es lo único que no se deshace. Sin cola que cierre, los botones van afuera del
// recuadro, como en el resto del bot.
// ⚠️ LA LISTA DICE LO QUE SE PIERDE DE VERDAD: tiene que seguir a `borrarMisDatos()` (worker.js) y a `olvidar()` (avisos.js). Hasta
// el 27/12/2026 no nombraba los Puntos de Tienda, los drops, el Pase, la crew ni las batallas grabadas, y se borraban igual
/** La pregunta, con sus dos botones (`baja:si::<id>` y `baja:no::<id>`). Pura */
export const borrarMsg = (id) => V.mensaje({ color: V.COLOR.rojo, efimero: true, dentro: [DR.titulo('borrar', '¿Borrar todo?'),
  V.T('Si sigues, se borra ahora y para siempre: **no se puede deshacer.**'),
  DR.fila('basura', 'Lo que se borra', '- Tu **perfil**, tu **foto** y tus **tarjetas**, también las de cada servidor\n' +
    '- Tus **Puntos de Tienda**, tus **drops** y todo lo que tienes de la Tienda\n' +
    '- Tu avance del **Pase de rapero**, tu Pase Premium y tu lugar en tu **crew**\n' +
    '- Tus batallas grabadas, que salen de la página\n' +
    '- Tus redes, tus votos, a quién felicitaste, tus inscripciones, tus frases del chat y el vínculo de tus avisos'),
  DR.fila('diario_b', 'Lo que se queda', 'Tus **resultados**, en el historial de los eventos. Si quieres que cambiemos tu nombre ahí, pídeselo a un admin.'),
  V.T('Además queda anotado que **no te vuelva a sumar solo**. Si después quieres volver, también se lo pides a un admin.'),
], filas: [[V.boton('Cancelar', 'baja:no::' + id), V.boton('Borrar mis datos', 'baja:si::' + id, 4)]] });
/** Después de tocar «Cancelar». Pura */
export const borrarNoMsg = () => V.avisoMsg('Listo, no borré nada. Todo lo tuyo sigue igual.');
/** Si algo falló a la mitad. Pura */
export const borrarMalMsg = (e) => V.avisoMsg('No pude terminar de borrar (`' + String(e).replace(/`/g, '').slice(0, 60) + '`). Prueba de nuevo en un rato: lo ' +
  'que ya se borró no vuelve.');
/** Lo que devolvió `borrarMisDatos()`: `{clave, r2}`. Pura */
export const borrarHechoMsg = (h) => V.avisoMsg('✅ **Listo.** ' + (h.clave
  ? 'Borré tu perfil, ' + (h.r2 ? (h.r2 === 1 ? 'una imagen' : h.r2 + ' imágenes') + ' entre tarjetas y foto' : 'tus tarjetas') + ', tus redes, tus votos, lo tuyo de la Tienda y el vínculo de tus avisos. '
  : 'No tenías perfil en la Liga; igual borré tus votos y solté tus avisos. ') + 'Quedó anotado que no te vuelva a sumar solo.\n' +
  '-# La página se pone al día en menos de una hora.');
