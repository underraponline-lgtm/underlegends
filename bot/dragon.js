// 🐉 LAS PIEZAS DEL DRAGÓN PARA LOS PANELES QUE ESCRIBE EL BOT (22/12/2026). Dlx: «cambia los mensajes y hazlo así» y «sigue
// con los otros nueve». Los mensajes fijos viven en bot/carteles_dragon.py; acá, lo que comparten los que arma el Worker:
// Soporte, Postulaciones, Verifícate, Busca rival, Recién llegados, De regreso y Elige tus avisos.
//
// ⚠️ Las direcciones y los íconos salen de `dragon_piezas.js`, que ESCRIBE `python bot/carteles_dragon.py --subir <carpeta>`:
// no se edita a mano (su self-check la compara con datos/dragon_piezas.json).
// ⚠️ El título de una fila con botón, hasta 15 letras: más largo se parte en el celular.
import * as V from './vista.js';
import { IMG, EMO } from './dragon_piezas.js';

/** Una imagen: `p_…` portada, `c_…` cola, `o_…` el cuerpo que separa. Sin la pieza, nada (nunca una imagen rota). Pura. */
export const im = (n, que = 'El dragón de Under Legends') => (IMG[n] ? V.galeria({ media: { url: IMG[n] }, description: que }) : null);
/** El título del mensaje, centrado, en mayúsculas y subrayado: una imagen, porque Discord no centra texto (Dlx, 22/12/2026). El
 *  texto va también como descripción, para quien usa lector de pantalla. Pura. */
export const titulo = (k, que) => im('t_' + k, que);
/** El ícono de una fila. Pura. */
export const ico = (n) => (EMO[n] ? '<:dr_' + n + ':' + EMO[n] + '> ' : '');
/** Las palabras de una fila, cada una con su emoji («📋 Formato»). El espacio duro las mantiene juntas en el celular. Pura. */
export const palabras = (xs) => (xs && xs.length ? '\n**' + xs.map((x) => x.replace(/ /g, '\u00a0')).join('**  **') + '**' : '');
/** Una fila: ícono, título grande, qué es (letra normal, con lo importante en negrita) y el botón al costado. ⚠️ `que` hasta ~90
 *  letras: dos renglones en la PC. `xs`, sólo si es un dato (Dlx, 22/12/2026: «no todo tiene que tener mini tag»). Pura. */
export const fila = (n, titulo, que, boton, xs) => V.seccion('## ' + ico(n) + titulo + '\n' + que + palabras(xs), boton);
/** Un botón con su emoji. Verde: haces algo · azul: lees más · rojo: reportas · los links, grises (Discord no deja otro). Pura. */
export const bot = (emoji, label, id, estilo = 3) => V.boton(label, id, estilo, { emoji: { name: emoji } });
/** Todo en una caja: la portada, lo de adentro y nada afuera. `piezas` puede traer huecos. Pura. */
export const panel = (color, piezas) => ({ flags: V.V2, allowed_mentions: { parse: [] }, components: [V.caja(color, piezas.filter(Boolean))] });
export const AIRE = { type: 14, divider: false, spacing: 1 };
//: el color de cada canal, el mismo de su portada
export const COL = { soporte: 0x2F7FD0, verificate: 0xE41373, postulaciones: 0xFF6A2B, batalla: 0xD62828, nuevos: 0xFF7AA8,
  regreso: 0x4757FF, avisos: 0xB23AD6 };
//: el ícono de cada actividad de «Recién llegados» y «De regreso»
export const ACT = { comp: 'copa_d', cypher: 'micro_m', din: 'mascara_p', entr: 'mira_a' };
