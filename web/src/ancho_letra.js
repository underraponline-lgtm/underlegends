// 📏 CUÁNTO MIDE UN TEXTO EN ARCHIVO, SIN DIBUJARLO (27/12/2026). La tarjeta de crew achica cada nombre hasta que entra, y lo
// hacía con un promedio por letra: 140 de los 211 nombres de la Liga eran más anchos que ese promedio («MAKMAH», un 24 %) y
// «VANDU» se salía de la tarjeta. Acá va el ancho de verdad de cada letra (Archivo 900, sin `kerning`), en milésimas del
// tamaño, medido en Chromium a 62, 100 y 125 %. Entre uno y otro la fuente cambia en línea recta (a 78 %, 1 % de error).
const LETRAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyz.,:;!?¡¿\'"()[]{}<>/\\|-_+=*#%&@$~^`·—–°ØÆŒßøæœ×«»‘’“”…•'];
const EN = [[62, '531 500 516 516 469 406 547 516 266 453 516 438 703 516 547 484 547 516 469 469 500 484 734 500 484 469 438 375 422 438 438 438 438 391 438 438 438 438 422 438 422 281 422 438 234 234 469 234 656 438 438 438 438 297 406 297 438 422 641 453 406 391 219 219 219 219 266 422 266 422 219 391 391 391 391 391 391 391 531 531 281 281 203 234 375 531 531 375 500 734 563 688 406 531 531 203 203 625 313 406 547 734 766 484 438 641 656 531 484 484 203 203 375 375 672 500'],
  [100, '781 781 781 781 719 672 828 828 375 672 828 672 969 828 828 719 828 781 719 719 828 781 1000 781 781 719 672 672 672 672 672 672 672 672 672 672 672 672 672 672 672 391 672 672 313 313 672 313 1000 672 672 672 672 438 609 438 672 609 938 672 609 563 328 328 328 328 328 609 328 609 281 500 391 391 391 391 391 391 656 656 313 313 281 328 563 656 656 406 656 1000 891 1016 609 656 656 297 328 1000 500 406 828 1016 1203 672 672 1016 1016 656 594 594 281 281 516 516 1000 500'],
  [125, '953 938 938 938 859 813 1016 1016 391 766 984 781 1172 1000 1016 859 1016 938 875 875 984 938 1234 969 969 875 813 734 813 813 813 813 813 750 828 813 813 797 813 797 813 531 797 781 344 344 766 344 1203 781 813 797 797 516 750 547 781 750 1172 828 750 688 375 375 375 375 391 750 391 750 328 594 391 391 391 391 391 391 750 750 313 313 297 422 672 750 750 438 766 1172 1063 1234 750 750 750 359 422 1250 625 406 1016 1250 1500 797 813 1266 1313 750 641 641 328 328 609 609 1141 500']].map(([p, t]) => [p, t.split(' ').map(Number)]);
const ESPACIO = { 62: 109, 100: 188, 125: 297 }, DIBUJO = /\p{Extended_Pictographic}/u;
const sola = (s, i) => {
  const [p, t] = EN[i], n = LETRAS.indexOf(s);
  return n >= 0 ? t[n] : s === ' ' ? ESPACIO[p] : DIBUJO.test(s) ? 1370 : /\p{M}|\uFE0F|\u200D/u.test(s) ? 0 : t[LETRAS.indexOf('W')];
};
/** El ancho de `txt` a 1 px de letra, con Archivo al `pct` % (de 62 a 125). `esp`: el espacio de más entre palabras. Una letra
 *  que no está en la tabla cuenta como la más ancha: se achica de más antes que salirse. */
export function anchoDe(txt, pct, esp = 0.14) {
  const i = pct > 100 ? 1 : 0, f = (pct - EN[i][0]) / (EN[i + 1][0] - EN[i][0]);
  return [...String(txt).normalize('NFD')].reduce((n, s) => n + sola(s, i) * (1 - f) + sola(s, i + 1) * f + (s === ' ' ? esp * 1000 : 0), 0) / 1000 || 0.4;
}
/** Con qué ancho de letra (62 a 125) `txt` llena `w` a `fs` px. */
export function pctPara(txt, w, fs) {
  const m = [62, 100, 125].map((p) => anchoDe(txt, p) * fs);
  if (w <= m[0]) return 62;
  if (w >= m[2]) return 125;
  const i = w > m[1] ? 1 : 0, p = [62, 100, 125];
  return Math.floor(p[i] + ((w - m[i]) / (m[i + 1] - m[i])) * (p[i + 1] - p[i]));
}
