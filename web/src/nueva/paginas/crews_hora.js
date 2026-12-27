// Cuándo cierra la semana de las crews, dicho con palabras. Lo usan la portada de Crews y la página de cada una.
import { hora } from '../../liga.js';
import { cierreCrews } from '../../crews.js';

/** «el lunes 28 a las 11 AM», en la hora de quien mira */
export function cierraEl(liga) {
  const ms = cierreCrews(liga);
  if (!ms || ms <= liga.ahora) return '';
  const d = String(liga.fechaLarga(ms) || ''), h = String(hora(ms) || '').replace(/:00(?=\s*[AP]M)/i, '');
  const dia = d === 'hoy' ? 'hoy' : 'el ' + d.replace(/ de .*$/, '');
  return h ? dia + ' a las ' + h : dia;
}
