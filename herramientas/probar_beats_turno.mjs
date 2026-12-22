// El reparto de los beats de la página (web/src/beats_turno.js), con la lista de verdad. `node herramientas/probar_beats_turno.mjs`
import fs from 'node:fs';
import { hacerTurno } from '../web/src/beats_turno.js';

const L = JSON.parse(fs.readFileSync(new URL('../web/src/beats_lista.json', import.meta.url), 'utf8'));
let malos = 0;
const ok = (c, q) => { console.log((c ? '  ✅ ' : '  ❌ ') + q); if (!c) malos += 1; };

let caja = '';
const nuevo = () => hacerTurno(() => caja, (x) => { caja = x; });
for (const [e, xs] of Object.entries(L)) {
  caja = '';
  const oidos = [];
  for (let v = 0; v < xs.length * 2; v++) {           // cada vuelta, una visita: la página se vuelve a abrir
    const T = nuevo();
    const i = T.elegir(e, 'liga', xs);
    ok.igual = (ok.igual ?? true) && T.elegir(e, 'liga', xs) === i;
    T.sono(xs[i]);
    oidos.push(xs[i].a);
  }
  ok(new Set(oidos.slice(0, xs.length)).size === xs.length, `${e}: el mismo círculo pasa por los ${xs.length} antes de repetir`);
  let cerca = Infinity;
  oidos.forEach((a, i) => { const j = oidos.indexOf(a, i + 1); if (j > 0) cerca = Math.min(cerca, j - i); });
  ok(cerca >= Math.floor(xs.length / 2), `${e}: y al dar la vuelta, el que antes vuelve tarda ${cerca} visitas`);
}
ok(ok.igual, 'lo que se baja de antes es lo que después suena');
{
  caja = '';
  const T = nuevo();
  const xs = L.trap;
  const c = ['liga', 'promos', 'sv-ffa', 'sv-dra', 'sv-tfc', 'sv-fvs'].map((s) => xs[T.elegir('trap', s, xs)].a);
  ok(new Set(c).size === c.length, 'seis círculos abiertos a la vez: seis beats distintos');
  const i = T.elegir('trap', 'liga', xs);
  T.sono(xs[i]);
  const j = T.siguiente(xs, i);
  ok(j !== i && xs[j].b !== xs[i].b, 'el que sigue es otro, y de otro beatmaker');
  T.soltar();
  ok(xs[T.elegir('trap', 'liga', xs)].a !== xs[i].a, 'al volver a abrir las historias, La Liga suena distinto');
}
{
  caja = '{roto';
  const una = [{ a: 'x', b: 'y' }];
  ok(nuevo().elegir('p:1', 'z', una) === 0 && nuevo().siguiente(una, 0) === 0, 'una promo suena con su canción, y una memoria rota no rompe nada');
  const T = hacerTurno(() => { throw new Error('no'); }, () => { throw new Error('no'); });
  T.sono(L.drill[0]);
  ok(L.drill[T.elegir('drill', 'a', L.drill)].a !== L.drill[0].a, 'sin poder guardar (modo privado), igual no repite en la visita');
}
console.log(malos ? `\n❌ ${malos} falla(s)` : '\n✅ el reparto de los beats');
process.exit(malos ? 1 : 0);
