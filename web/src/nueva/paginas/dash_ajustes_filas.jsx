// 🎛️ LAS FILAS DE AJUSTES (`AJ` del artifact), una lista por parte. Son datos y no un dibujo fijo para que el buscador muestre la misma
// fila con su control. Lo que mueve a todos va a la barra «Guardar»; lo demás se guarda al tocarlo y se deshace con el aviso de abajo.
import { mult, siglaDe } from '../../liga.js';
import { Bt, Sel, Sw, mil, pl } from './dash_nucleo.jsx';
import { DEF_AP, DEF_RIT, F, NIVELES_AVISO, aBarra, guardaAj, horaTx, prendido, pv, svsVivo } from './dash_ajustes_nucleo.jsx';

const ops = (xs, v, tx) => [...new Set(xs.concat(v == null ? [] : [v]))].sort((a, b) => a - b).map((x) => [String(x), tx(x)]);
const HORAS = Array.from({ length: 24 }, (_x, h) => String(h).padStart(2, '0') + ':00');
const opHoras = (v) => (HORAS.includes(v) || !v ? HORAS : HORAS.concat(v).sort()).map((h) => [h, horaTx(h)]);
const siNo = (v) => (v ? 'Prendido' : 'Apagado');

/** `[clave, nombre, qué hace, control]`; `ab(x)` abre lo que va debajo de las filas */
export function filasDe(D, parte, ab) {
  const { aj, d } = D, c = d.chat || {}, oc = (k) => D.ocup === k;
  const fila = (k, t, q, el) => ({ k, t, q: q || '', el: <F key={k} D={D} k={k} t={t} d={q}>{el}</F> });
  const directo = (cual, t, on, si, no) => <Sw t={t} on={on} ocup={oc(cual)} pon={(v) => guardaAj(D, cual, cual, v, v ? si : no)} />;
  if (parte === 'avisos') {
    const n = (d.sistema || {}).suscripciones, suena = !aj.campana_pausada, an = aj.aviso_anotado !== false, ae = aj.aviso_evento || {}, tb = aj.turno_boton !== false;
    const nv = NIVELES_AVISO[aj.avisos_nivel] ? aj.avisos_nivel : 'normal', gens = [...new Set((c.generales || []).map((x) => x.sv))].sort();
    return [
      fila('campana', 'Campana de la página', suena ? 'Llega a ' + pl(n || 0, 'celular o computadora', 'celulares y computadoras') : 'En pausa: no le llega a nadie',
        <Sw t="Campana de la página" on={pv(D, 'campana', suena)} ocup={oc('campana_pausada')} pon={(v) => aBarra(D, { k: 'campana', t: 'Campana de la página', de: siNo(suena), a: siNo(v), raw: v, cual: 'campana_pausada', f: !v,
          d: v ? 'Vuelve a sonar cuando se anuncia un evento.' : pl(n || 0, 'aparato deja', 'aparatos dejan') + ' de recibir avisos.', listo: v ? 'La campana vuelve a sonar.' : 'La campana quedó en pausa.' })} />),
      fila('anotado', '15 minutos antes', 'Avisa a los anotados que ya empieza',
        <Sw t="15 minutos antes" on={pv(D, 'anotado', an)} ocup={oc('aviso_anotado')} pon={(v) => aBarra(D, { k: 'anotado', t: '15 minutos antes', de: siNo(an), a: siNo(v), raw: v, cual: 'aviso_anotado', f: v,
          d: v ? 'Empieza a avisarle a la gente desde el próximo evento con hora.' : 'Nadie recibe el aviso antes de su evento.', listo: v ? 'Prendido: sale desde el próximo evento con hora.' : 'El aviso de 15 minutos antes quedó apagado.' })} />),
      fila('turno_boton', 'Avísame cuando me toque', 'El botón en el chat durante un evento',
        directo('turno_boton', 'Avísame cuando me toque', tb, 'Prendido: sale en el próximo evento.', 'El botón se va de los chats en un minuto.')),
      fila('avisos_nivel', 'Aviso de cada evento', { poco: 'El campeón y cuántos compitieron', normal: 'Además, el podio con sus puntos', todo: 'Además, quién subió, debutó y ganó insignias' }[nv],
        <Sel t="Aviso de cada evento" v={nv} ocup={oc('avisos_nivel')} op={Object.entries(NIVELES_AVISO)} pon={(v) => guardaAj(D, 'avisos_nivel', 'avisos_nivel', v, 'Guardado: vale desde el próximo evento.')} />),
      gens.length ? fila('aviso_resto', 'Si un servidor no tiene chat', 'A dónde va su aviso',
        <Sel t="Si un servidor no tiene chat" v={ae.resto || ''} ocup={oc('aviso_evento')} op={[['', 'No se manda'], ...gens.map((s) => [s, 'Al general de ' + siglaDe(s)])]}
          pon={(v) => guardaAj(D, 'aviso_resto', 'aviso_evento', (x) => ({ sv: (x || {}).sv || {}, resto: v }), 'Guardado: vale desde el próximo evento.')} />) : null,
      D.owner ? fila('ulaya_ia', 'ULAYA contesta con IA', 'Responde preguntas de la gente',
        directo('ulaya_ia', 'ULAYA contesta con IA', aj.ulaya_ia !== false, 'ULAYA contesta con IA otra vez.', 'ULAYA contesta sólo con la Guía.')) : null,
    ].filter(Boolean);
  }
  if (parte === 'bot') {
    const svs = svsVivo(D), def = c.def || {}, r = Object.assign({}, def.ritmo || DEF_RIT, aj.ritmo || {}), s = aj.silencio || null, a = Object.assign({}, def.apuestas || DEF_AP, aj.apuestas || {});
    const ju = aj.jurado || {}, on = svs.some((x) => ju[x] !== false), nOn = svs.filter((x) => ju[x] !== false).length, inv = aj.invitar_oyentes || {};
    const dR = def.ritmo || DEF_RIT, dA = def.apuestas || DEF_AP, base = (x) => Object.assign({ montos: dA.montos, minutos: dA.minutos }, x || {});
    const ritmo = (k, v) => { const f = (x) => { const y = Object.assign({ normal: dR.normal, batalla: dR.batalla }, x || {}, { [k]: Number(v) }); return y.normal === dR.normal && y.batalla === dR.batalla ? null : { normal: y.normal, batalla: y.batalla }; };
      return guardaAj(D, 'ritmo_' + k, 'ritmo', f, 'Guardado: vale desde el próximo mensaje.'); };
    const apu = (k, o, ok) => guardaAj(D, k, 'apuestas', (x) => { const y = Object.assign(base(x), o); return { montos: y.montos, minutos: y.minutos, apagadas: y.apagadas || {}, prendidas: y.prendidas || {} }; }, ok);
    const sil = (o) => guardaAj(D, 'silencio' + (o.hasta ? '2' : ''), 'silencio', (x) => { const y = Object.assign({ desde: '00:00', hasta: '09:00' }, x || {}, o); return o.desde === '' ? null : y.desde === y.hasta ? Object.assign(y, { hasta: y.desde === '09:00' ? '10:00' : '09:00' }) : y; },
      o.desde === '' ? 'El bot ya no tiene horas de silencio.' : 'Guardado: vale desde esta noche.');
    const L = [dA.montos, [50, 100, 250, 500], [100, 250, 500, 1000], [250, 500, 1000, 2500, 5000].slice(0, 4), [500, 1000, 2500, 5000]], vA = a.montos.join(','), opA = [...new Set(L.concat([a.montos]).map((x) => x.join(',')))]
      .map((x) => { const y = x.split(','); return [x, mil(y[0]) + ' a ' + mil(y[y.length - 1])]; });
    return [
      fila('prendidos', 'Dónde habla', 'En ' + svs.filter((x) => prendido(D, x)).length + ' de ' + svs.length + ' servidores. Se elige en cada uno', <Bt k="f" onClick={() => D.va('ajustes/servidores')}>Ir a Servidores</Bt>),
      fila('ritmo_normal', 'Entre un mensaje y otro', 'Lo menos que espera', <Sel t="Entre un mensaje y otro" v={String(r.normal)} ocup={oc('ritmo')} op={ops([3, 5, 10, 15, 20, 30], r.normal, (x) => x + ' minutos')} pon={(v) => ritmo('normal', v)} />),
      fila('ritmo_batalla', 'Donde cuenta cada batalla', 'Lo menos que espera ahí', <Sel t="Donde cuenta cada batalla" v={String(r.batalla)} ocup={oc('ritmo')} op={ops([1, 2, 3, 5, 10], r.batalla, (x) => pl(x, 'minuto', 'minutos'))} pon={(v) => ritmo('batalla', v)} />),
      fila('silencio', 'Se calla desde', 'Hora del este', <Sel t="Se calla desde" v={s ? s.desde : ''} ocup={oc('silencio')} op={[['', 'Nunca'], ...opHoras(s && s.desde)]} pon={(v) => sil({ desde: v })} />),
      fila('silencio2', 'Vuelve a hablar', s ? 'Hora del este' : 'Primero elige desde cuándo se calla', <Sel t="Vuelve a hablar" v={s ? s.hasta : '09:00'} ocup={!s || oc('silencio')} op={opHoras(s && s.hasta)} pon={(v) => sil({ hasta: v })} />),
      svs.length ? fila('jurado', 'ULAYA opina de cada batalla', nOn && nOn < svs.length ? 'Dice quién cree que ganó. En ' + nOn + ' de ' + svs.length + ' servidores' : 'Dice quién cree que ganó',
        <Sw t="ULAYA opina de cada batalla" on={pv(D, 'jurado', on)} ocup={oc('jurado')} pon={(v) => aBarra(D, { k: 'jurado', t: 'ULAYA opina', de: siNo(on), a: siNo(v), raw: v, cual: 'jurado', f: v ? null : Object.fromEntries(svs.map((x) => [x, false])),
          d: v ? 'En todos los servidores.' : 'Se apaga en los ' + svs.length + ' servidores. También puedes apagarla en uno solo.', listo: 'Guardado: vale desde la próxima batalla.' })} />) : null,
      svs.length ? fila('oyentes', 'Invitar a quien escucha', 'Prendido en ' + svs.filter((x) => inv[x] === true).length + ' de ' + svs.length + ' servidores. Se elige en cada uno', <Bt k="f" onClick={() => D.va('ajustes/servidores')}>Ir a Servidores</Bt>) : null,
      fila('apuestas', 'Los botones para apostar', 'En Puntos de Tienda: ' + a.montos.map(mil).join(', '), <Sel t="Los botones para apostar" v={vA} ocup={oc('apuestas')} op={opA} pon={(v) => apu('apuestas', { montos: v.split(',').map(Number) }, 'Guardado: vale desde la próxima batalla.')} />),
      fila('apuestas_otros', 'Otros montos', 'De 2 a 4 números, de menor a mayor', <Bt k="f" onClick={() => ab('montos')}>Escribirlos</Bt>),
      fila('apuestas_min', 'Tiempo para apostar', 'Desde que se anuncia la batalla', <Sel t="Tiempo para apostar" v={String(a.minutos)} ocup={oc('apuestas')} op={ops([1, 2, 3, 5, 10, 15], a.minutos, (x) => pl(x, 'minuto', 'minutos'))} pon={(v) => apu('apuestas_min', { minutos: Number(v) }, 'Guardado: vale desde la próxima batalla.')} />),
    ].filter(Boolean);
  }
  if (parte === 'liga') {
    const pr = (cual, t, def, xs, extra) => { const v = aj[cual] ?? def; return fila(cual, t, extra, <Sel t={t} v={String(pv(D, cual, v))} ocup={oc(cual)} op={ops(xs, v, mil).concat([['otro', 'Otro precio']])}
      pon={(x) => (x === 'otro' ? ab('precios') : aBarra(D, { k: cual, t, de: mil(v), a: mil(x), raw: x, cual, f: Number(x), d: 'En Puntos de Tienda. Vale para la próxima crew que lo pague.', listo: t + ' cuesta ' + mil(x) + ' Puntos de Tienda.' }))} />); };
    const r = aj.crews_ranking || { modo: 'todos', n: 5 }, cla = (x) => (x.modo === 'todos' ? 'todos' : x.modo + ':' + (x.n || 5)), tx = (k) => { const [m, n] = k.split(':'); return m === 'todos' ? 'Todos' : m === 'mejores' ? (n === '1' ? 'El mejor' : 'Los ' + n + ' mejores') : pl(n, 'elegido', 'elegidos'); };
    const de = cla(r), L = ['todos', ...[3, 5, 8, 10].map((n) => 'mejores:' + n), ...[3, 5, 8].map((n) => 'reps:' + n)], ms = aj.mes_sacar || {};
    return [
      fila('sorteo', 'Sorteo del Premium', 'Abrirlo, cerrarlo y ver quién entró', <Bt k="f" onClick={() => (D.hay.amano ? D.va('amano/sorteos') : ab('sorteo'))}>{D.hay.amano ? 'Ir' : 'Abrirlo'}</Bt>),
      pr('crew_precio', 'Crear una crew', 2500, [0, 500, 1000, 2500, 5000, 10000], 'En Puntos de Tienda'),
      pr('crew_precio_nombre', 'Cambiarle el nombre', 1000, [0, 500, 1000, 2500, 5000], 'O la sigla, en Puntos de Tienda'),
      pr('crew_precio_logo', 'Cambiarle el logo', 1000, [0, 500, 1000, 2500, 5000], 'En Puntos de Tienda. Si no se aprueba, se devuelven'),
      fila('crews_ranking', 'Cómo suma el ranking', 'Quiénes cuentan de cada crew. Los elegidos los marca su líder', <Sel t="Cómo suma el ranking" v={pv(D, 'crews_ranking', de)} ocup={oc('crews_ranking')} op={[...new Set(L.concat(de))].map((k) => [k, tx(k)]).concat([['otro', 'Otro número']])}
        pon={(v) => (v === 'otro' ? ab('precios') : aBarra(D, { k: 'crews_ranking', t: 'Cómo suma el ranking de crews', de: tx(de), a: tx(v), raw: v, cual: 'crews_ranking', f: { modo: v.split(':')[0], n: Number(v.split(':')[1] || r.n || 5) }, d: 'Mueve los puntos de todas las crews.', listo: 'Guardado: el ranking de crews cambia en la próxima revisión.' }))} />),
      fila('mes_sacar', 'Premios del mes', (ms.quitar || []).length ? 'Sacaste ' + pl(ms.quitar.length, 'nominado', 'nominados') : 'Nominados y ganadores', <Bt k="f" onClick={() => ab('premios')}>Ver</Bt>),
    ].filter(Boolean);
  }
  if (parte === 'eventos') {
    const es = Object.keys(aj.eventos_estilo || {}).length, nu = Object.values(aj.eventos_nuevos || {}).filter((x) => x === 1).length;
    return [
      fila('eventos_estilo', 'Eventos de estilo', 'Cuentan para el estilo de cada uno. ' + (es ? pl(es, 'marcado', 'marcados') : 'Ninguno marcado'), <Bt k="f" onClick={() => ab('cuales')}>Elegir cuáles</Bt>),
      fila('eventos_nuevos', 'Eventos de nuevos', 'Quien compite ahí se lleva el Premium. ' + (nu ? pl(nu, 'marcado', 'marcados') + ' a mano' : 'Los que se detectan solos'), <Bt k="f" onClick={() => ab('cuales')}>Elegir cuáles</Bt>),
      fila('comentarios', 'Comentarios simulados', 'Quién sale y quién no', <Bt k="f" onClick={() => ab('comentarios')}>Ver quiénes</Bt>),
    ];
  }
  // las llaves
  const f = (d.fondos_vistos || []).length, vs = Object.keys(d.vs_fondos || {}).length;
  return [
    fila('vs', 'Fondo del VS', vs ? 'Uno por servidor. ' + pl(vs, 'puesto', 'puestos') + ' a mano' : 'Uno por servidor', <Bt k="f" onClick={() => ab('vs')}>Elegir</Bt>),
    D.ve('fondos') ? fila('fondos', 'Fondos de la gente', f ? pl(f, 'que ya se ve', 'que ya se ven') : 'Nadie tiene uno puesto', <Bt k="f" onClick={() => ab('fondos')}>Revisar</Bt>) : null,
  ].filter(Boolean);
}
export const PARTES_AJ = [['avisos', 'Avisos'], ['bot', 'El bot en vivo'], ['llaves', 'Llaves y fondos'], ['liga', 'Pase, crews y Salón'], ['eventos', 'Eventos y comentarios']];
export const multTx = (x) => mult(x);
