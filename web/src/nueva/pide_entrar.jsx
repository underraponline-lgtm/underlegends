// 🚪 «ENTRA CON TU CUENTA» NUNCA VA SIN SU BOTÓN (31/12/2026): en cuatro lugares lo decíamos y no había dónde tocar.
import { entrar } from './entrar.js';

/** Un mensaje después de tocar algo: si pide entrar, trae el botón. Al volver queda en la misma página */
export const Dice = ({ t }) => (/^Entra con tu cuenta/.test(t) ? <>{t} <button type="button" className="lk" onClick={() => entrar()}>Entrar</button></> : t);
