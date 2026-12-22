// 💎 CÓMO SE CONSIGUE HOY EL PREMIUM, EN UN SOLO LUGAR (22/12/2026): lo dicen la página del Pase (pase.jsx) y ULAYA
// (ulaya_temas.js), y con dos copias una se queda vieja. ⚠️ De momento no tiene precio (Dlx, 22/12/2026: «que de momento no
// hay precio»): acá no va ninguno, ni cuándo lo habría
import { PRUEBA_DIAS } from '../../bot/premium_regalos.js';

export const SIN_PRECIO = 'De momento el Premium no tiene precio.';
//: [el título, el texto en su página, y dicho por ULAYA donde «acá» sería otra cosa]
export const PREMIUM_COMO = [
  ['El rol «Pase Premium» de DRA', 'Es lo que lo desbloquea en la T1. Lo tienes o no lo tienes: el Pase se entera solo, en la próxima vuelta del ciclo.'],
  ['Se sortea acá', 'El sorteo es para quien todavía no tiene el Premium: entrar es gratis y se sortea en vivo en esta página. Más abajo.', 'En el sorteo de la página del Pase: entrar es gratis y es para quien todavía no lo tiene.'],
  ['Se gana en eventos', 'Algunos eventos de la Liga lo dan como premio.', 'En eventos: algunos de la Liga lo dan como premio.'],
];
//: lo que contesta ULAYA
export const PREMIUM_LISTA = PREMIUM_COMO.map((x) => x[2]).filter(Boolean).concat([
  'En el Evento de Nuevos de DRA: competir en uno te lo regala por la temporada.',
  'Para probarlo: ' + PRUEBA_DIAS + ' días gratis, una vez por cuenta, si estás verificado.']);
