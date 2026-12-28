// 🛒 LO DEMÁS DE LA TIENDA (28/12/2026): tus temas de la página, salir en las historias y «avísame cuando salga». Lo guarda
// bot/extras.js (`/api/extras`); acá se pide una vez y todos lo leen. `TEMA` es el que se está viendo (o probando).
import { useEffect, useState } from 'react';
import { ajx, ponAjx } from './ajustes_nueva.js';
import { TEMAS } from './temas.js';

const W = typeof window !== 'undefined' ? window : {};
let MIO = null, DE = '', yendo = null;
const avisa = () => W.dispatchEvent(new Event('lg:extras'));
const pide = (c) => fetch('/api/extras', c ? { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c) } : { credentials: 'same-origin' })
  .then((r) => r.json().catch(() => ({ error: 'red' }))).catch(() => ({ error: 'red' }));

/** Lo tuyo: `{saldo, temas: [{id, dev}], historia, quiere}`; `null` sin cuenta o mientras llega */
export function useExtras(dc) {
  const [, pinta] = useState(0);
  const id = (dc && String(dc.id || '')) || '';
  useEffect(() => { const f = () => pinta((n) => n + 1); W.addEventListener('lg:extras', f); return () => W.removeEventListener('lg:extras', f); }, []);
  useEffect(() => {
    if (!id || (MIO && DE === id) || yendo) return;
    yendo = pide().then((j) => { yendo = null; if (j && j.ok) { MIO = j; DE = id; avisa(); } });
  }, [id]);
  return id && DE === id ? MIO : null;
}
/** Compra, devuelve, sale o pide aviso. Contesta lo tuyo ya cambiado, o `{error}` */
export async function extra(c) {
  const j = await pide(c);
  if (j && j.ok) { MIO = j; DE = String((W.DC && W.DC.id) || DE); avisa(); if (c.tema || c.devolver || c.historia) W.dispatchEvent(new Event('lg:saldo')); }
  return j;
}
const ERR = { saldo: 'No te alcanzan los Puntos.', espera: 'Ya lo hiciste varias veces hoy. Prueba mañana.', tarde: 'Ya pasaron las 24 horas para devolverlo.', perfil: 'Primero verifícate: sale con tu nombre de la Liga.',
  ya: 'Ya estás en las historias.', lleno: 'Hoy ya hay doce personas en las historias. Prueba mañana.', todavia: 'La Tienda abre cuando arranque la temporada.', entrar: 'Entra con tu cuenta y prueba de nuevo.' };
export const errExtra = (j) => ERR[j && j.error] || 'No se pudo. Prueba de nuevo.';

// ── el tema puesto ──
let PRU = '';
try { PRU = sessionStorage.getItem('lg:tema-pru') || ''; } catch (e) { /* sin prueba */ }
/** El tema que se ve ahora: el que estás probando o el que elegiste; '' es el de la Liga */
export const temaPuesto = () => (TEMAS[PRU] ? PRU : TEMAS[ajx().tsv] ? ajx().tsv : '');
export const probando = () => (TEMAS[PRU] ? PRU : '');
export function probarTema(id) {
  PRU = id || '';
  try { if (PRU) sessionStorage.setItem('lg:tema-pru', PRU); else sessionStorage.removeItem('lg:tema-pru'); } catch (e) { /* vale para ahora */ }
  W.dispatchEvent(new Event('lg:ajx'));
}
export function ponerTema(id) {
  PRU = ''; try { sessionStorage.removeItem('lg:tema-pru'); } catch (e) { /* nada */ }
  const t = TEMAS[id];
  ponAjx({ tsv: t ? id : undefined, m: t ? t[0] : undefined, v: t ? t[1] : undefined, f: undefined });
}
/** Abre la ventana de los temas: sin `id`, todos */
export const abrirTemas = (id) => W.dispatchEvent(new CustomEvent('lg:temas', { detail: id || '' }));
