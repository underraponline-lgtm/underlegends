// El puente con la cañería (bot/paginas/nucleo.js y compañía), para la página nueva. Es el mismo de `web/src/App.jsx`
// (`envolver()`), copiado aquí para no tocar la app de hoy: las funciones de la cañería son globales, y al envolverlas cada
// una avisa con un evento `lg:*` cuando corre.
//
// ⚠️ UNA SOLA APP POR CARGA. Lo ya envuelto lleva la marca `__inicio`: si la app de hoy llegó primero, esto no envuelve
// nada y la nueva quedaría sorda. Por eso la página elige qué app baja antes de pedirla (ver `5_parche_montar.md`).
// ⚠️ Renombrar una de estas funciones en la cañería deja a la página sin enterarse, sin fallar.
const W = typeof window !== 'undefined' ? window : {};

function envolver(nombre, evento, avisar) {
  const f = W[nombre];
  if (typeof f !== 'function' || f.__inicio) return;
  const g = function () {
    const r = f.apply(this, arguments);
    try { if (!avisar || avisar()) W.dispatchEvent(new CustomEvent(evento)); } catch (e) { /* nada */ }
    return r;
  };
  g.__inicio = true;
  W[nombre] = g;
}

function firmaCuenta() {
  try { return (localStorage.getItem('lg:dc') || '') + '|' + (localStorage.getItem('lg:yo') || ''); } catch (e) { return null; }
}

let puesto = false;
/** Envuelve la cañería, una vez. Se llama al cargar el módulo de la app, antes de dibujar */
export function tenderPuente() {
  if (puesto || typeof window === 'undefined') return;
  puesto = true;
  envolver('pintaDatos', 'lg:datos');
  envolver('pintaEncuestas', 'lg:enc');
  envolver('pintaVivo', 'lg:vivo');
  envolver('ir', 'lg:ruta');
  // la cuenta: sólo avisa si cambió quién eres (cada lobby nuevo llama a `pintaCuenta()`)
  let firmaVieja = firmaCuenta();
  envolver('pintaCuenta', 'lg:cuenta', () => {
    const f = firmaCuenta();
    if (f !== null && f === firmaVieja) return false;
    firmaVieja = f;
    return true;
  });
  envolver('guardarSigo', 'lg:sigo');
  envolver('pintaPopCuenta', 'lg:cuentaest');
  envolver('pintaPrecios', 'lg:precios');
  // los perfiles llegan aparte: `perfiles()` (datos.js) avisa al contestar, la llame quien la llame
  const f = W.perfiles;
  if (typeof f === 'function' && !f.__inicio) {
    const g = function () {
      const r = f.apply(this, arguments);
      Promise.resolve(r).then((d) => { if (d) W.dispatchEvent(new Event('lg:perfiles')); }).catch(() => {});
      return r;
    };
    g.__inicio = true;
    W.perfiles = g;
  }
}

/** La ruta, siempre como `#/…` aunque la dirección sea `/freestyle-rap/…`. Lo que vuelve de entrar (`#access_token=…`) va tal cual */
export function rutaHash() {
  const h = location.hash || '';
  if (/^#(access_token|error)=/.test(h) || !W.rutaLG) return h;
  return '#/' + W.rutaLG();
}
