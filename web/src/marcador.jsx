// 🖊️ LA LETRA DE MARCADOR de la tarjeta de crew (27/12/2026): un trazo por letra, dibujado por el remake para la Liga. No es una
// fuente. La punta biselada sale de repetir el trazo corrido en diagonal. Cada letra: `[ancho, trazo]`, en 100 de alto.
const L = {'A': [66, 'M4 102 L34 2 L58 104 M10 68 L68 58'],
  'B': [64, 'M14 4 L10 100 M2 10 C40 -8 70 14 22 46 C82 44 70 104 4 98'],
  'C': [62, 'M60 16 C40 -8 6 20 6 56 C6 96 36 108 62 84'],
  'D': [66, 'M14 6 L12 98 M0 12 C50 -8 80 40 60 74 C46 96 22 102 2 96'],
  'E': [62, 'M58 8 C30 0 8 12 12 28 C14 40 28 46 46 46 C18 48 2 62 6 82 C10 102 40 102 62 90'],
  'F': [60, 'M14 8 L10 104 M2 12 L62 4 M10 54 L50 46'],
  'G': [66, 'M60 18 C42 -8 6 18 6 58 C6 98 48 108 56 80 L58 60 M34 62 L72 56'],
  'H': [66, 'M12 2 L8 102 M58 0 L54 104 M2 56 L70 46'],
  'I': [20, 'M14 2 L10 100'],
  'J': [56, 'M44 2 L42 76 C40 104 8 104 4 80 M20 8 L64 0'],
  'K': [62, 'M14 2 L10 102 M60 4 L14 56 L64 104'],
  'L': [54, 'M14 0 L8 94 L58 88'],
  'M': [80, 'M4 104 L14 4 L40 64 L68 2 L76 104'],
  'N': [64, 'M6 104 L12 4 L54 100 L62 0'],
  'O': [68, 'M38 4 C2 4 -4 98 34 98 C76 98 72 4 28 9'],
  'P': [60, 'M14 4 L10 104 M0 14 C46 -10 80 36 12 60'],
  'Q': [70, 'M38 4 C2 4 -4 98 34 98 C76 98 72 4 28 9 M40 68 L70 108'],
  'R': [62, 'M14 4 L10 104 M0 14 C46 -10 76 32 14 52 L64 104'],
  'S': [58, 'M58 12 C40 -6 8 6 12 28 C16 48 56 46 56 72 C56 100 18 106 2 86'],
  'T': [66, 'M0 13 L70 4 M36 8 L32 104'],
  'U': [64, 'M10 2 C4 60 2 100 32 100 C60 100 58 50 60 0'],
  'V': [66, 'M4 2 L32 102 L66 0'],
  'W': [88, 'M4 2 L20 102 L42 40 L62 102 L86 0'],
  'X': [64, 'M6 4 L62 102 M62 2 L2 104'],
  'Y': [64, 'M4 4 L33 54 M66 0 L22 106'],
  'Z': [66, 'M6 11 L62 6 L4 97 L70 91'],
  '0': [60, 'M34 4 C2 4 -4 98 30 98 C68 98 64 4 24 9'],
  '1': [30, 'M4 22 L24 2 L20 102'],
  '2': [62, 'M6 24 C14 -6 60 -2 52 34 C46 60 20 78 4 96 L64 91'],
  '3': [56, 'M6 10 C40 -8 66 26 24 46 C74 46 60 110 2 92'],
  '4': [62, 'M46 104 L50 2 L4 68 L66 61'],
  '5': [60, 'M60 5 L16 8 L12 46 C54 32 72 98 6 97'],
  '6': [56, 'M48 4 C8 30 -4 96 32 98 C68 96 50 42 10 64'],
  '7': [58, 'M4 9 L60 4 L20 104'],
  '8': [58, 'M34 48 C-4 32 22 -6 42 6 C64 22 6 56 8 80 C10 108 64 102 56 76 C52 58 42 52 34 48'],
  '9': [58, 'M54 20 C30 -12 -2 40 24 50 C46 52 56 24 56 14 L44 104'],
  '_': [54, 'M2 112 L52 108'],
  '-': [36, 'M2 56 L36 51'],
  '.': [14, 'M6 98 L8 98'],
  '[': [26, 'M24 0 L6 4 L4 104 L22 102'],
  ']': [26, 'M2 2 L20 0 L18 104 L0 106'],
  ' ': [28, ''],
  '#': [60, 'M22 6 L10 98 M46 4 L34 96 M2 36 L62 30 M0 68 L58 62'],
  '!': [16, 'M12 0 L8 66 M7 96 L8 96']};
const base = (c) => c.normalize('NFD')[0];
/** ¿Se puede escribir entero con el marcador? Si le falta una letra, el nombre va con la condensada. */
export const puedeMarcador = (t) => [...t].every((c) => L[base(c)]);
export function Marcador({ r, lado, txt, col, id }) {
  let X = 0;
  const g = [...txt].map((ch, j) => {
    const b = base(ch), [a, p] = L[b], x = X; X += a + 22;
    const mas = ch === 'Ñ' ? ' M14 -16 C26 -30 36 -8 52 -22' : ch !== b ? ' M30 -12 L44 -26' : '';
    return <path key={j} transform={'translate(' + x + ' ' + [0, -4, 3, -2, 4, -3][j % 6] + ') rotate(' + [-2, 1.5, -1, 2][j % 4] + ' 30 50)'} d={p + mas} />;
  });
  X -= 22;
  const w = r.w - 20, h = r.h * 0.72, s = Math.min(h / 104, w / (X + 14)), W = (X + 14) * s, n = Math.min(12.5, Math.max(10, 3.5 / s));
  const x = (lado === 'izq' ? r.x + 10 : lado === 'der' ? r.x + r.w - 10 - W : r.x + (r.w - W) / 2) + 7 * s, y = r.y + (r.h - 118 * s) / 2;
  return <g transform={'translate(' + x + ' ' + y + ') scale(' + s + ') skewX(-7)'} fill="none" stroke={col} strokeWidth={n} strokeLinecap="round" strokeLinejoin="round">
    <g id={id}>{g}{txt.includes('_') ? null : <path d={'M' + X * 0.06 + ' 127 C' + X * 0.4 + ' 117 ' + X * 0.75 + ' 119 ' + X + ' 114'} />}</g>
    {[-2, -1, 1, 2].map((k) => <use key={k} href={'#' + id} x={k * n * 0.24} y={-k * n * 0.2} />)}</g>;
}
