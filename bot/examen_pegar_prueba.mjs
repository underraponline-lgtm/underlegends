// 🎓 Las preguntas que se pegan en el Dashboard: se leen bien, se dice qué les falta y lo que sale lo acepta el servidor.
// 🔒 Las de aquí son inventadas: el repo es público y las de verdad no se escriben nunca en él.
import assert from 'node:assert/strict';
import { comoTermino, leerPegado, limpias, queFalta, sumar } from '../web/src/nueva/paginas/dash_examen_util.js';
import { validar } from './examen_probadores.js';

const bien = leerPegado('¿De qué color es la pared?\n* Azul\n- Roja\n- Verde\n\n2. Esta pregunta va en\ndos renglones, ¿se junta?\n• No\n✓ Sí\r\n\r\n¿Sin renglón en blanco sale otra?\n- No\n* Sí\n¿Cuántas van con ésta?\n* Cuatro\nb) Tres');
assert.equal(bien.mal.length, 0);
assert.deepEqual(bien.xs.map((p) => [p.t, p.ops.length, p.ops[p.b]]), [['¿De qué color es la pared?', 3, 'Azul'], ['Esta pregunta va en dos renglones, ¿se junta?', 2, 'Sí'], ['¿Sin renglón en blanco sale otra?', 2, 'Sí'], ['¿Cuántas van con ésta?', 2, 'Cuatro']]);
const [guardadas, error] = validar(limpias(bien.xs), [], 1);
assert.equal(error, ''); assert.equal(guardadas.length, 4);

const mal = leerPegado('¿Ésta no dice cuál es?\n- Una\n- Otra\n\n¿Ésta marca dos a la vez?\n* Una\n* Otra\n\n¿Y ésta tiene una sola?\n* Una\n\n¿Con dos iguales qué pasa?\n* Una\n- una');
assert.equal(mal.xs.length, 0);
assert.deepEqual(mal.mal.map((m) => m.i), [1, 2, 3, 4]);
assert.match(mal.mal[0].q, /correcta/); assert.match(mal.mal[1].q, /dos marcadas/); assert.match(mal.mal[2].q, /al menos dos/); assert.match(mal.mal[3].q, /iguales/);
assert.deepEqual(leerPegado('  \n\n'), { xs: [], mal: [] });
assert.deepEqual(leerPegado('* una respuesta suelta').xs, []);

// pegar otra vez la misma no la repite, y conserva su cuenta de fallos
const j = sumar(guardadas, leerPegado('¿de qué color es la PARED?\n- Azul\n* Roja\n\n¿Y ésta es nueva o no?\n* Sí\n- No').xs);
assert.deepEqual([j.xs.length, j.cambian, j.entran, j.xs[0].id === guardadas[0].id, j.xs[0].ops[j.xs[0].b]], [5, 1, 1, true, 'Roja']);

// todo lo que aquí se da por listo, el servidor lo acepta; y al revés
const casos = [['corta', ['a', 'b'], 0], ['Una pregunta bien escrita', ['a', 'b'], 0], ['Una pregunta bien escrita', ['a', ' '], 0], ['Una pregunta bien escrita', ['a', 'A'], 0], ['Una pregunta bien escrita', ['a', 'b'], 2], ['Una pregunta bien escrita', ['a', 'b', 'c', 'd', 'e', 'f'], 0], ['Una pregunta bien escrita', ['a'], 0], ['Una pregunta bien escrita', ['a', 'b'], -1]];
for (const [t, ops, b] of casos) assert.equal(!queFalta({ t, ops, b }), !validar(limpias([{ t, ops, b }]))[1], JSON.stringify([t, ops, b]));

const ex = { si: 1, n: 10, pasa: 7, de: 2 };
assert.deepEqual(comoTermino({ premio: 0, ex: null }, { si: 0 }), ['Terminó. Le toca el Pase', true]);
assert.equal(comoTermino({ premio: 0, ex: null }, ex)[1], false);
assert.match(comoTermino({ premio: 0, ex: { intento: 1, bien: 5, n: 10, paso: 0 } }, ex)[0], /un intento/);
assert.match(comoTermino({ premio: 0, ex: { intento: 2, bien: 5, n: 10, paso: 0 } }, ex)[0], /No pasó/);
assert.deepEqual(comoTermino({ premio: 5, ex: { intento: 1, bien: 8, n: 10, paso: 1 } }, ex)[1], false);
assert.deepEqual(comoTermino({ premio: 0, ex: { intento: 1, bien: 8, n: 10, paso: 1 } }, ex)[1], true);
console.log('examen_pegar_prueba: bien');
