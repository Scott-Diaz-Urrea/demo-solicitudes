// Ejecutar con: node pruebas.js
import assert from 'node:assert/strict';
import { FERIADOS, PERSONAS, ESTADOS } from './datos.js';
import * as L from './logica.js';

let bien = 0;
const fallas = [];
function prueba(nombre, fn) {
  try { fn(); bien += 1; console.log(`  bien   ${nombre}`); }
  catch (e) { fallas.push(nombre); console.log(`  FALLA  ${nombre}\n         ${e.message}`); }
}
const AHORA = new Date(2026, 11, 30, 10, 0);
const COMPRA = { que: 'Notebook', proveedor: 'Proveedor', monto: 850000, motivo: 'Reemplazo' };
const REEMBOLSO = { fecha: '2026-12-28', monto: 12000, motivo: 'Taxi', comprobante: 'boleta.pdf' };
const nueva = (autor, datos = COMPRA, tipo = 'compra', lista = []) => {
  const r = L.crear(lista, { autor, tipo, datos, enviar: true }, AHORA);
  assert.ok(r.ok, JSON.stringify(r));
  return [...lista, r.solicitud];
};
const decide = (lista, quien, accion, comentario) => L.decidir(lista, lista.at(-1).id, { quien, accion, comentario }, AHORA);
const aplica = (lista, r) => { assert.ok(r.ok, r.error); return L.guardarEn(lista, r.solicitud); };
const rechazado = (r, patron) => { assert.equal(r.ok, false, 'debió rechazarse'); assert.match(r.error, patron); };

console.log('\nRutas');
for (const [monto, esperada] of [
  [1, 'diego'], [200000, 'diego'], [200001, 'diego,valentina'], [1000000, 'diego,valentina'], [1000001, 'diego,valentina,martin'],
]) prueba(`compra de ${L.pesos(monto)}: ${esperada}`, () => assert.equal(
  L.rutaDe({ tipo: 'compra', autor: 'camila', datos: { monto } }).map((p) => p.persona).join(), esperada));
prueba('reembolso y vacaciones', () => {
  assert.equal(L.rutaDe({ tipo: 'reembolso', autor: 'camila', datos: {} }).map((p) => p.id).join(), 'jefatura,finanzas');
  assert.equal(L.rutaDe({ tipo: 'vacaciones', autor: 'camila', datos: {} }).map((p) => p.id).join(), 'jefatura,rrhh');
});

console.log('\nRegla 1: nadie resuelve lo propio');
prueba('Diego no puede aprobar la suya', () => rechazado(decide(nueva('diego'), 'diego', 'aprobar'), /propia/));
prueba('la de Diego la resuelve Martín en el paso de Jefatura', () => {
  const l = nueva('diego');
  assert.equal(L.pasoActual(l[0]).persona, 'martin');
  assert.equal(L.pasoActual(l[0]).id, 'jefatura');
  assert.equal(aplica(l, decide(l, 'martin', 'aprobar'))[0].paso, 1);
});
prueba('ninguna ruta incluye a quien pide', () => {
  for (const autor of ['camila', 'diego']) for (const [tipo, monto] of [['compra', 5], ['compra', 500000], ['compra', 5e6], ['reembolso', 5], ['vacaciones', 5]])
    assert.ok(L.rutaDe({ tipo, autor, datos: { monto } }).every((p) => p.persona !== autor));
});
prueba('solo Camila y Diego crean solicitudes', () => {
  for (const p of PERSONAS) assert.equal(L.crear([], { autor: p.id, tipo: 'compra', datos: COMPRA, enviar: true }, AHORA).ok, ['camila', 'diego'].includes(p.id));
});
prueba('compra grande de Diego: Martín decide en reemplazo de Jefatura y como Gerencia', () => {
  let l = nueva('diego', { ...COMPRA, monto: 1000001 });
  assert.deepEqual(L.rutaDe(l[0]).map((p) => `${p.persona} ${L.calidadDe(p)}`), ['martin en reemplazo de Jefatura', 'valentina como Finanzas', 'martin como Gerencia']);
  assert.match(L.notaDeRuta(l[0]), /Martín Silva decide dos veces.*en reemplazo de Jefatura.*Diego Muñoz.*como Gerencia.*\$1\.000\.000/);
  l = aplica(l, decide(l, 'martin', 'aprobar'));
  rechazado(decide(l, 'martin', 'aprobar'), /Valentina/);
  l = aplica(l, decide(l, 'valentina', 'aprobar'));
  l = aplica(l, decide(l, 'martin', 'aprobar'));
  assert.equal(l[0].estado, 'aprobada'); assert.equal(l[0].historial.length, 4);
});
prueba('la nota de ruta distingue un reemplazo simple y no aparece si no hay', () => {
  assert.match(L.notaDeRuta(nueva('diego')[0]), /^Martín Silva decide en reemplazo de Jefatura/);
  assert.equal(L.notaDeRuta(nueva('camila', { ...COMPRA, monto: 5000000 })[0]), '');
});

console.log('\nRegla 2: solo resuelve quien tiene el paso');
prueba('en Jefatura no resuelven Finanzas, RR. HH. ni Gerencia', () => {
  for (const q of ['valentina', 'andrea', 'martin']) rechazado(decide(nueva('camila'), q, 'aprobar'), /Diego/);
});
prueba('Diego no decide dos veces', () => {
  let l = nueva('camila'); l = aplica(l, decide(l, 'diego', 'aprobar'));
  rechazado(decide(l, 'diego', 'aprobar'), /Valentina/);
});
prueba('un borrador no se puede resolver', () => {
  const r = L.crear([], { autor: 'camila', tipo: 'compra', datos: {}, enviar: false }, AHORA);
  rechazado(decide([r.solicitud], 'diego', 'aprobar'), /no está en revisión/);
});
prueba('persona o decisión inexistente', () => {
  rechazado(decide(nueva('camila'), 'nadie', 'aprobar'), /Diego/);
  rechazado(decide(nueva('camila'), 'diego', 'borrar'), /no existe/);
});
prueba('los botones coinciden con la regla', () => {
  const [s] = nueva('camila');
  assert.deepEqual(L.accionesDe('diego', s), ['aprobar', 'devolver', 'rechazar']);
  assert.deepEqual(L.accionesDe('valentina', s), []);
  assert.deepEqual(L.accionesDe('camila', s), ['anular']);
});
prueba('cada persona ve solo lo que le corresponde', () => {
  const [s] = nueva('camila');
  assert.deepEqual(PERSONAS.filter((p) => L.puedeVer(p.id, s)).map((p) => p.id), ['camila', 'diego', 'martin']);
});
prueba('un borrador solo lo ve quien lo creó, también si lo anula', () => {
  const b = L.crear([], { autor: 'camila', tipo: 'compra', datos: { que: 'Secreta' }, enviar: false }, AHORA).solicitud;
  const a = L.anular([b], b.id, { quien: 'camila' }, AHORA).solicitud;
  for (const s of [b, a]) {
    assert.deepEqual(PERSONAS.filter((p) => L.puedeVer(p.id, s)).map((p) => p.id), ['camila']);
    assert.equal(L.filtrar([s], 'martin').length, 0);
    assert.equal(L.filtrar([s], 'martin', { estado: s.estado }).length, 0);
    assert.ok(!L.aCSV(L.filtrar([s], 'martin')).includes('Secreta'));
    assert.equal(L.resumen([s], AHORA).total, 0);
  }
  assert.equal(L.filtrar([b], 'camila').length, 1);
  const enviada = L.modificar([b], b.id, { quien: 'camila', datos: COMPRA, enviar: true }, AHORA).solicitud;
  assert.ok(L.puedeVer('martin', enviada));
});

console.log('\nRegla 3: comentario al rechazar o devolver');
for (const accion of ['rechazar', 'devolver']) {
  prueba(`${accion} sin comentario, con 4 letras o solo espacios se rechaza`, () => {
    for (const c of [undefined, '', 'abcd', '        ', '  abcd  ']) rechazado(decide(nueva('camila'), 'diego', accion, c), /5 caracteres/);
  });
  prueba(`${accion} con 5 letras se acepta`, () => assert.ok(decide(nueva('camila'), 'diego', accion, 'abcde').ok));
}
prueba('aprobar no exige comentario', () => assert.ok(decide(nueva('camila'), 'diego', 'aprobar').ok));

console.log('\nRegla 4: la corregida vuelve al primer paso');
const devuelta = () => {
  let l = nueva('camila'); l = aplica(l, decide(l, 'diego', 'aprobar'));
  return aplica(l, decide(l, 'valentina', 'devolver', 'Falta la cotización'));
};
const corrige = (l, datos, quien = 'camila', enviar = true) => L.modificar(l, l.at(-1).id, { quien, datos, enviar }, AHORA);
prueba('devuelta en Finanzas y corregida: decide Jefatura', () => {
  const l = devuelta(); assert.equal(l[0].estado, 'devuelta');
  const [s] = aplica(l, corrige(l, { ...COMPRA, motivo: 'Con cotización' }));
  assert.equal(s.estado, 'revision'); assert.equal(s.paso, 0); assert.equal(L.pasoActual(s).persona, 'diego');
  assert.deepEqual(L.rutaConEstado(s).map((p) => p.estado), ['actual', 'pendiente']);
  assert.deepEqual(s.historial.at(-1).cambios, [{ campo: 'motivo', antes: 'Reemplazo', despues: 'Con cotización' }]);
});
prueba('si cambia el monto, cambia la ruta', () => {
  const l = devuelta(); assert.equal(L.rutaDe(aplica(l, corrige(l, { ...COMPRA, monto: 1500000 }))[0]).length, 3);
});
prueba('otra persona no puede corregirla', () => rechazado(corrige(devuelta(), COMPRA, 'diego'), /quien creó/));
prueba('en revisión no se puede cambiar', () => rechazado(corrige(nueva('camila'), COMPRA), /en revisión/));
prueba('una corrección con datos inválidos se rechaza', () => assert.ok(corrige(devuelta(), { ...COMPRA, monto: 0 }).errores.monto));

console.log('\nRegla 5: los estados finales no cambian');
const finales = {
  aprobada: () => { let l = nueva('camila', { ...COMPRA, monto: 1000 }); return aplica(l, decide(l, 'diego', 'aprobar')); },
  rechazada: () => { const l = nueva('camila'); return aplica(l, decide(l, 'diego', 'rechazar', 'No corresponde')); },
  anulada: () => { const l = nueva('camila'); return aplica(l, L.anular(l, l[0].id, { quien: 'camila' }, AHORA)); },
};
for (const [estado, hacer] of Object.entries(finales)) prueba(`${estado}: no se aprueba, devuelve, corrige ni anula`, () => {
  const l = hacer(); assert.equal(l[0].estado, estado);
  for (const p of PERSONAS) {
    for (const a of ['aprobar', 'rechazar', 'devolver']) rechazado(decide(l, p.id, a, 'comentario'), /ya no cambia/);
    rechazado(L.anular(l, l[0].id, { quien: p.id }, AHORA), /ya no cambia/);
    assert.deepEqual(L.accionesDe(p.id, l[0]), []);
  }
  rechazado(corrige(l, COMPRA), /ya no cambia/);
});
prueba('anular: solo quien la creó, desde borrador, revisión o devuelta', () => {
  rechazado(L.anular(nueva('camila'), 'SOL-1001', { quien: 'diego' }, AHORA), /quien creó/);
  assert.ok(L.anular(devuelta(), 'SOL-1001', { quien: 'camila' }, AHORA).ok);
  const b = L.crear([], { autor: 'camila', tipo: 'compra', datos: {}, enviar: false }, AHORA).solicitud;
  assert.ok(L.anular([b], b.id, { quien: 'camila' }, AHORA).ok);
});

console.log('\nRegla 6: historial');
prueba('cada acción agrega una línea y conserva las anteriores', () => {
  let l = devuelta(); const antes = structuredClone(l[0].historial);
  l = aplica(l, corrige(l, { ...COMPRA, motivo: 'Otro' }));
  assert.equal(l[0].historial.length, antes.length + 1);
  assert.deepEqual(l[0].historial.slice(0, -1), antes);
  assert.deepEqual(antes.map((h) => `${h.persona}:${h.accion}`), ['camila:enviar', 'diego:aprobar', 'valentina:devolver']);
  const h = antes[2];
  assert.equal(h.cuando, AHORA.toISOString()); assert.equal(h.comentario, 'Falta la cotización');
});
prueba('una acción rechazada no deja línea ni modifica nada', () => {
  const l = nueva('camila'); const copia = structuredClone(l);
  decide(l, 'valentina', 'aprobar'); decide(l, 'diego', 'rechazar', ''); decide(l, 'diego', 'aprobar');
  assert.deepEqual(l, copia);
});

console.log('\nRegla 7: monto entero mayor que cero');
for (const v of ['', null, undefined, 0, -5, 1.5, '0', '-5', '1,5', '1.5', '10.00', 'mil', '1e5', NaN, Infinity, '1000000000', '12.34.567'])
  prueba(`rechaza ${JSON.stringify(v) ?? 'sin dato'}${Number.isNaN(v) ? ' (NaN)' : ''}`, () => {
    assert.equal(L.leerMonto(v), null);
    for (const [tipo, datos] of [['compra', COMPRA], ['reembolso', REEMBOLSO]])
      assert.ok(L.crear([], { autor: 'camila', tipo, datos: { ...datos, monto: v }, enviar: true }, AHORA).errores.monto);
  });
prueba('acepta 850000, 850.000 y $850.000', () => { for (const v of [850000, '850000', '850.000', '$850.000', ' $ 850.000 ']) assert.equal(L.leerMonto(v), 850000); });

console.log('\nRegla 8: días hábiles');
const habiles = (a, b) => L.contarHabiles(a, b).habiles;
prueba('lunes a viernes: 5', () => assert.equal(habiles('2027-01-04', '2027-01-08'), 5));
prueba('lunes a domingo: 5, el sábado no cuenta', () => assert.equal(habiles('2027-01-04', '2027-01-10'), 5));
prueba('28 de diciembre de 2026 al 8 de enero de 2027: 9, sin Año Nuevo', () => {
  const c = L.contarHabiles('2026-12-28', '2027-01-08');
  assert.equal(c.habiles, 9); assert.equal(c.finDeSemana, 2); assert.deepEqual(c.feriados.map((f) => f.nombre), ['Año Nuevo']);
});
prueba('Fiestas Patrias 2027 (13 al 24 de septiembre): 9', () => assert.equal(habiles('2027-09-13', '2027-09-24'), 9));
prueba('Semana Santa 2027 (22 al 28 de marzo): 4', () => assert.equal(habiles('2027-03-22', '2027-03-28'), 4));
prueba('cambio de hora: no pierde ni repite días', () => { assert.equal(L.contarHabiles('2027-03-29', '2027-04-11').dias.length, 14); assert.equal(L.contarHabiles('2027-08-30', '2027-09-12').dias.length, 14); });
prueba('fechas al revés o inexistentes: 0', () => { assert.equal(habiles('2027-01-08', '2027-01-04'), 0); assert.equal(habiles('2027-02-30', '2027-03-02'), 0); });
prueba('todos los feriados son fechas válidas', () => { for (const d of Object.keys(FERIADOS)) assert.ok(L.aFecha(d), d); });
const vacaciones = (desde, hasta, lista = [], autor = 'camila') => L.crear(lista, { autor, tipo: 'vacaciones', datos: { desde, hasta }, enviar: true }, AHORA);
prueba('rechaza solo fin de semana, pasado, orden inverso, fecha inexistente y año sin feriados', () => {
  assert.match(vacaciones('2027-01-09', '2027-01-10').errores.hasta, /no hay días hábiles/);
  assert.match(vacaciones('2026-12-29', '2027-01-05').errores.desde, /anterior a hoy/);
  assert.match(vacaciones('2027-01-08', '2027-01-05').errores.hasta, /anterior al primero/);
  assert.match(vacaciones('2027-02-30', '2027-03-05').errores.desde, /no existe/);
  assert.match(vacaciones('2028-12-28', '2029-01-05').errores.hasta, /hasta 2028/);
});

console.log('\nRegla 9: saldo');
prueba('20 días con saldo 20 se acepta; 21 se rechaza', () => {
  assert.equal(habiles('2027-01-04', '2027-01-29'), 20);
  assert.ok(vacaciones('2027-01-04', '2027-01-29').ok);
  assert.match(vacaciones('2027-01-04', '2027-02-01').errores.hasta, /Pides 21 días y tienes 20 días/);
});
prueba('lo que está en revisión ya descuenta', () => {
  const l = [vacaciones('2027-01-04', '2027-01-22').solicitud];
  assert.equal(L.saldoDisponible(l, 'camila'), 5);
  assert.ok(!vacaciones('2027-02-01', '2027-02-08', l).ok);
  assert.ok(vacaciones('2027-02-01', '2027-02-05', l).ok);
});
prueba('rechazada y anulada devuelven el saldo; el de otra persona no cambia', () => {
  let l = [vacaciones('2027-01-04', '2027-01-22').solicitud];
  assert.equal(L.saldoDisponible(l, 'diego'), 20);
  l = aplica(l, L.anular(l, l[0].id, { quien: 'camila' }, AHORA));
  assert.equal(L.saldoDisponible(l, 'camila'), 20);
});
prueba('al corregir, se vuelve a revisar el saldo sin contarse a sí misma', () => {
  let l = [vacaciones('2027-01-04', '2027-01-22').solicitud];
  l = aplica(l, decide(l, 'diego', 'devolver', 'Cambia las fechas'));
  assert.ok(corrige(l, { desde: '2027-01-04', hasta: '2027-01-29' }).ok);
  assert.ok(!corrige(l, { desde: '2027-01-04', hasta: '2027-02-05' }).ok);
});

console.log('\nVacaciones cruzadas');
const base = () => [vacaciones('2027-01-11', '2027-01-15').solicitud];
const cruza = (desde, hasta, l = base(), autor = 'camila') => vacaciones(desde, hasta, l, autor).errores?.hasta || '';
prueba('se rechaza si comparte aunque sea un día, y dice cuál y sus fechas', () => {
  for (const [d, h] of [['2027-01-11', '2027-01-15'], ['2027-01-15', '2027-01-18'], ['2027-01-06', '2027-01-11'], ['2027-01-12', '2027-01-13'], ['2027-01-06', '2027-01-20']])
    assert.match(cruza(d, h), /Se cruza con tus vacaciones SOL-1001 \(En revisión\), del 11-01-2027 al 15-01-2027/);
});
prueba('el día anterior y el siguiente se aceptan', () => {
  assert.ok(vacaciones('2027-01-06', '2027-01-10', base()).ok); assert.ok(vacaciones('2027-01-16', '2027-01-19', base()).ok);
});
prueba('las aprobadas también bloquean', () => {
  let l = base(); l = aplica(l, decide(l, 'diego', 'aprobar')); l = aplica(l, decide(l, 'andrea', 'aprobar'));
  assert.match(cruza('2027-01-15', '2027-01-18', l), /SOL-1001 \(Aprobada\)/);
});
prueba('anuladas, rechazadas, devueltas, borradores y las de otra persona no cuentan', () => {
  const l = base();
  assert.equal(cruza('2027-01-11', '2027-01-15', aplica(l, L.anular(l, 'SOL-1001', { quien: 'camila' }, AHORA))), '');
  for (const a of ['rechazar', 'devolver']) assert.equal(cruza('2027-01-11', '2027-01-15', aplica(l, decide(l, 'diego', a, 'Otro motivo'))), '');
  const b = L.crear([], { autor: 'camila', tipo: 'vacaciones', datos: { desde: '2027-01-11', hasta: '2027-01-15' }, enviar: false }, AHORA).solicitud;
  assert.equal(cruza('2027-01-11', '2027-01-15', [b]), '');
  assert.equal(cruza('2027-01-11', '2027-01-15', base(), 'diego'), '');
});
prueba('al corregir no se cruza consigo misma, pero sí con otra enviada después', () => {
  let l = base(); l = aplica(l, decide(l, 'diego', 'devolver', 'Cambia las fechas'));
  assert.ok(corrige(l, { desde: '2027-01-12', hasta: '2027-01-15' }).ok);
  l = [...l, vacaciones('2027-01-14', '2027-01-20', l).solicitud];
  const r = L.modificar(l, 'SOL-1001', { quien: 'camila', datos: l[0].datos, enviar: true }, AHORA);
  assert.match(r.errores.hasta, /SOL-1002/);
});
prueba('un borrador cruzado se guarda, pero no se envía', () => {
  let l = base(); const datos = { desde: '2027-01-15', hasta: '2027-01-18' };
  l = aplica(l, L.crear(l, { autor: 'camila', tipo: 'vacaciones', datos, enviar: false }, AHORA));
  assert.match(corrige(l, datos).errores.hasta, /Se cruza/);
});

console.log('\nFormularios');
prueba('faltan datos: un mensaje por campo', () => assert.deepEqual(
  Object.keys(L.crear([], { autor: 'camila', tipo: 'reembolso', datos: {}, enviar: true }, AHORA).errores), ['fecha', 'monto', 'motivo', 'comprobante']));
prueba('el gasto no puede tener fecha futura', () => assert.ok(L.crear([], { autor: 'camila', tipo: 'reembolso', datos: { ...REEMBOLSO, fecha: '2026-12-31' }, enviar: true }, AHORA).errores.fecha));
prueba('tipo inexistente se rechaza', () => assert.ok(!L.crear([], { autor: 'camila', tipo: 'constructor', datos: {}, enviar: true }, AHORA).ok));
prueba('un borrador se guarda incompleto, se edita y se envía', () => {
  let l = [L.crear([], { autor: 'camila', tipo: 'compra', datos: { que: 'Mesa' }, enviar: false }, AHORA).solicitud];
  assert.ok(!corrige(l, { que: 'Mesa' }).ok);
  l = aplica(l, corrige(l, COMPRA, 'camila', false)); assert.equal(l[0].estado, 'borrador');
  l = aplica(l, corrige(l, COMPRA)); assert.equal(l[0].estado, 'revision');
});

console.log('\nDatos iniciales');
prueba('24 solicitudes: 10 compras, 7 reembolsos, 7 vacaciones y todos los estados', () => {
  const l = L.datosIniciales(AHORA); const n = (t) => l.filter((s) => s.tipo === t).length;
  assert.deepEqual([l.length, n('compra'), n('reembolso'), n('vacaciones')], [24, 10, 7, 7]);
  for (const e of Object.keys(ESTADOS)) assert.ok(l.some((s) => s.estado === e), e);
  for (const p of ['diego', 'valentina', 'andrea', 'martin']) assert.ok(L.porDecidir(l, p).length, p);
});
prueba('sirven abriendo la demo cualquier día de 2026 a 2030', () => {
  for (let d = new Date(2026, 11, 30, 0, 5); d.getFullYear() < 2031; d.setDate(d.getDate() + 1)) {
    const l = L.datosIniciales(d);
    assert.equal(l.length, 24);
    for (const s of l) {
      for (const h of s.historial) {
        const c = new Date(h.cuando);
        assert.ok(c < d, 'fecha futura'); assert.equal(L.motivoNoHabil(L.claveDia(c)), null, 'acción en día no hábil');
      }
    }
    const activas = l.filter((s) => s.tipo === 'vacaciones' && ['aprobada', 'revision'].includes(s.estado));
    for (const s of activas) assert.equal(L.vacacionesCruzadas(l, { autor: s.autor, id: s.id, ...s.datos }), null, 'vacaciones cruzadas');
    assert.ok(L.saldoDisponible(l, 'camila') >= 0 && L.saldoDisponible(l, 'diego') >= 0);
  }
});

console.log('\nResumen');
prueba('monto del mes y tiempo medio, calculados a mano', () => {
  const t = (dia, hora) => new Date(2026, 11, dia, hora);
  let l = [];
  const paso = (r) => { l = aplica(l, r); };
  paso(L.crear(l, { autor: 'camila', tipo: 'compra', datos: { ...COMPRA, monto: 100000 }, enviar: true }, t(1, 10)));
  paso(L.decidir(l, 'SOL-1001', { quien: 'diego', accion: 'aprobar' }, t(2, 10))); // 24 h
  paso(L.crear(l, { autor: 'camila', tipo: 'compra', datos: { ...COMPRA, monto: 300000 }, enviar: true }, t(3, 10)));
  paso(L.decidir(l, 'SOL-1002', { quien: 'diego', accion: 'aprobar' }, t(3, 22))); // 12 h
  paso(L.decidir(l, 'SOL-1002', { quien: 'valentina', accion: 'aprobar' }, t(5, 22))); // 48 h
  paso(L.crear(l, { autor: 'camila', tipo: 'compra', datos: { ...COMPRA, monto: 50000 }, enviar: true }, new Date(2026, 10, 3, 10)));
  paso(L.decidir(l, 'SOL-1003', { quien: 'diego', accion: 'aprobar' }, new Date(2026, 10, 4, 10))); // 24 h, noviembre
  const r = L.resumen(l, AHORA);
  assert.equal(r.monto, 400000); assert.equal(r.montoAnterior, 50000); assert.equal(r.cantidad, 2);
  assert.equal(r.respuesta / 3600000, 27); assert.equal(r.porPaso[0].media / 3600000, 20);
  assert.equal(r.porEstado.aprobada, 3); assert.equal(L.resumen([], AHORA).respuesta, null);
});
prueba('filtros combinados', () => {
  const l = L.datosIniciales(AHORA);
  assert.equal(L.filtrar(l, 'martin').length, 22);
  assert.equal(L.filtrar(l, 'andrea').every((s) => s.tipo === 'vacaciones'), true);
  const r = L.resumen(l, AHORA);
  assert.equal(r.total, 22); assert.ok(!('borrador' in r.porEstado));
  assert.equal(Object.values(r.porEstado).reduce((a, b) => a + b), 22);
  assert.ok(L.filtrar(l, 'martin', { tipo: 'compra', autor: 'diego' }).every((s) => s.tipo === 'compra' && s.autor === 'diego'));
  assert.equal(L.filtrar(l, 'martin', { tipo: 'vacaciones', estado: 'rechazada' }).length, 0);
});

console.log('\nCSV');
prueba('BOM, punto y coma, comillas y saltos de línea', () => {
  const csv = L.aCSV(nueva('camila', { ...COMPRA, motivo: 'Uno; "dos"\ntres' }));
  assert.ok(csv.startsWith('\ufeffNúmero;Tipo;')); assert.ok(csv.includes('"Uno; ""dos""\ntres"')); assert.ok(csv.includes(';850000;'));
});
prueba('neutraliza =, +, -, @ y sus disfraces', () => {
  for (const v of ['=1+1', '+56', '-2', '@SUMA(A1)', '\t=1', ' =1', '\uff1d1']) {
    const l = nueva('camila'); l[0].datos.proveedor = v;
    assert.ok(L.aCSV(l).includes(`;'${v}`), v);
  }
  const l = nueva('camila', { ...COMPRA, que: '=HYPERLINK("x";"y")' });
  assert.ok(L.aCSV(l).includes('"\'=HYPERLINK(""x"";""y"")"'));
});

console.log('\nDatos guardados en el navegador');
const guardado = (cambio = () => {}) => {
  const g = { version: L.VERSION, persona: 'diego', solicitudes: L.datosIniciales(AHORA), presentada: true };
  cambio(g); return JSON.stringify(g);
};
prueba('lo que guarda la demo se vuelve a leer igual', () => assert.deepEqual(L.leerGuardado(guardado()).solicitudes, L.datosIniciales(AHORA)));
prueba('dañados o de otra versión: se descartan', () => {
  for (const t of [null, '', 'x', '{', '[]', 'null', '{}', guardado((g) => { g.version = 0; }), guardado((g) => { g.persona = 'x'; }),
    guardado((g) => { g.solicitudes = {}; }), guardado((g) => { g.solicitudes[0] = null; }), guardado((g) => { g.solicitudes[0].historial = []; }),
    guardado((g) => { g.solicitudes[0].estado = 'toString'; }), guardado((g) => { g.solicitudes[0].datos = null; }),
    guardado((g) => { g.solicitudes[1].id = g.solicitudes[0].id; }), guardado((g) => { g.solicitudes[0].historial[0].cuando = 'ayer'; }),
    guardado((g) => { g.solicitudes.find((s) => s.estado === 'revision').paso = 9; }),
    guardado((g) => { g.solicitudes[0].historial[0].cambios = [null]; })]) assert.equal(L.leerGuardado(t), null, String(t).slice(0, 60));
});

console.log(`\n${bien} pruebas correctas, ${fallas.length} con falla.`);
if (fallas.length) process.exit(1);
