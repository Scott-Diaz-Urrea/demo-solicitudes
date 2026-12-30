// Reglas y cálculos. Este archivo no toca la pantalla ni el almacenamiento.
// Las acciones devuelven { ok: true, solicitud } o { ok: false, error, errores? }
// y nunca modifican la solicitud recibida.

import {
  PERSONAS, PASOS, TRAMOS_COMPRA, TIPOS, ESTADOS, FERIADOS,
  COMENTARIO_MINIMO, SOLICITUDES_INICIALES,
} from './datos.js';

export const VERSION = 1;
export const FINALES = ['aprobada', 'rechazada', 'anulada'];
export const MONTO_MAXIMO = 999999999;
export const LARGOS = { que: 80, proveedor: 80, motivo: 400, comprobante: 100, comentario: 500 };

const tiene = (objeto, clave) => typeof clave === 'string' && Object.hasOwn(objeto, clave);
export const persona = (id) => PERSONAS.find((p) => p.id === id) || null;
const falla = (error, errores) => ({ ok: false, error, ...(errores && { errores }) });

/* ---------- Fechas ---------- */

const dos = (n) => String(n).padStart(2, '0');
export const claveDia = (f) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;

// Fecha al mediodía, para que los cambios de hora no muevan el día.
export function aFecha(clave) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clave || '');
  if (!m) return null;
  const f = new Date(+m[1], +m[2] - 1, +m[3], 12);
  return claveDia(f) === clave ? f : null;
}

export function sumarDias(clave, n) {
  const f = aFecha(clave);
  f.setDate(f.getDate() + n);
  return claveDia(f);
}

export const ANIOS_CON_FERIADOS = [...new Set(Object.keys(FERIADOS).map((d) => +d.slice(0, 4)))].sort();

export function motivoNoHabil(clave) {
  if (tiene(FERIADOS, clave)) return FERIADOS[clave];
  const dia = aFecha(clave).getDay();
  return dia === 0 || dia === 6 ? 'Fin de semana' : null;
}

// Regla 8: cuenta de lunes a viernes, sin feriados.
export function contarHabiles(desde, hasta) {
  const inicio = aFecha(desde);
  const fin = aFecha(hasta);
  const cuenta = { habiles: 0, finDeSemana: 0, feriados: [], dias: [] };
  if (!inicio || !fin || fin < inicio) return cuenta;
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) {
    const dia = aFecha(d).getDay();
    const finde = dia === 0 || dia === 6;
    const habil = !motivoNoHabil(d);
    if (habil) cuenta.habiles += 1;
    else if (finde) cuenta.finDeSemana += 1;
    else cuenta.feriados.push({ fecha: d, nombre: FERIADOS[d] });
    cuenta.dias.push({ fecha: d, habil, motivo: motivoNoHabil(d) });
    if (cuenta.dias.length >= 366) break;
  }
  return cuenta;
}

/* ---------- Montos ---------- */

// Regla 7: entero mayor que cero. Acepta 850000, 850.000 y $850.000.
export function leerMonto(valor) {
  if (typeof valor === 'number') return Number.isInteger(valor) && valor > 0 && valor <= MONTO_MAXIMO ? valor : null;
  const texto = String(valor ?? '').trim().replace(/^\$\s*/, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(texto)) return null;
  const n = Number(texto.replaceAll('.', ''));
  return n > 0 && n <= MONTO_MAXIMO ? n : null;
}

/* ---------- Ruta de aprobación ---------- */

export function rutaDe({ tipo, autor, datos }) {
  let pasos = TIPOS[tipo].ruta;
  if (tipo === 'compra') {
    const monto = leerMonto(datos.monto);
    if (!monto) return [];
    pasos = TRAMOS_COMPRA.find((t) => t.hasta === null || monto <= t.hasta).ruta;
  }
  // Regla 1: si el paso le tocaría a quien pide, lo resuelve su reemplazo.
  return pasos.map((id) => ({
    id,
    nombre: PASOS[id].nombre,
    persona: PASOS[id].persona === autor ? PASOS[id].reemplazo : PASOS[id].persona,
    reemplazo: PASOS[id].persona === autor,
  }));
}

// En qué calidad decide: "como Gerencia" o "en reemplazo de Jefatura".
export const calidadDe = (paso) => `${paso.reemplazo ? 'en reemplazo de' : 'como'} ${paso.nombre}`;

// Explica los reemplazos y por qué alguien decide dos veces. Vacío si no hace falta.
export function notaDeRuta(s) {
  const ruta = rutaDe(s);
  const cubre = ruta.find((p) => p.reemplazo);
  if (!cubre) return '';
  const quien = persona(cubre.persona).nombre;
  const motivo = `porque ${persona(s.autor).nombre} no puede aprobar lo que pidió`;
  const otra = ruta.find((p) => p !== cubre && p.persona === cubre.persona);
  if (!otra) return `${quien} decide ${calidadDe(cubre)}, ${motivo}.`;
  return `${quien} decide dos veces: primero ${calidadDe(cubre)}, ${motivo}, y al final ${calidadDe(otra)}, porque la compra supera ${pesos(TRAMOS_COMPRA.at(-2).hasta)}.`;
}

export const pasoActual = (s) => (s.estado === 'revision' ? rutaDe(s)[s.paso] || null : null);

const ENVIOS = ['enviar', 'corregir'];
const DECISIONES = ['aprobar', 'rechazar', 'devolver'];

// Ruta con lo que ocurrió en cada paso desde el último envío.
export function rutaConEstado(s) {
  let desde = -1;
  s.historial.forEach((h, i) => { if (ENVIOS.includes(h.accion)) desde = i; });
  const vuelta = desde < 0 ? [] : s.historial.slice(desde);
  const decisiones = vuelta.filter((h) => DECISIONES.includes(h.accion));
  return rutaDe(s).map((paso, i) => {
    const d = decisiones[i];
    if (d) {
      const llegada = vuelta[vuelta.indexOf(d) - 1];
      const estado = { aprobar: 'aprobado', rechazar: 'rechazado', devolver: 'devuelto' }[d.accion];
      return { ...paso, estado, cuando: d.cuando, demora: new Date(d.cuando) - new Date(llegada.cuando) };
    }
    if (s.estado === 'revision' && i === s.paso) return { ...paso, estado: 'actual', desde: vuelta.at(-1).cuando };
    return { ...paso, estado: 'pendiente' };
  });
}

/* ---------- Permisos ---------- */

// Lo que nunca se envió (borradores, también los anulados) solo lo ve quien lo creó.
export const fueEnviada = (s) => s.historial.some((h) => ENVIOS.includes(h.accion));

export function puedeVer(id, s) {
  const p = persona(id);
  if (!p) return false;
  if (s.autor === id) return true;
  if (!fueEnviada(s)) return false;
  if (p.veTodo) return true;
  return s.historial.some((h) => h.persona === id) || pasoActual(s)?.persona === id;
}

export function accionesDe(id, s) {
  const acciones = [];
  if (pasoActual(s)?.persona === id && s.autor !== id) acciones.push('aprobar', 'devolver', 'rechazar');
  if (s.autor === id && !FINALES.includes(s.estado)) {
    if (s.estado === 'borrador') acciones.push('editar');
    if (s.estado === 'devuelta') acciones.push('corregir');
    acciones.push('anular');
  }
  return acciones;
}

export const ultima = (s) => s.historial.at(-1);
const recientes = (a, b) => ultima(b).cuando.localeCompare(ultima(a).cuando) || b.id.localeCompare(a.id);
const antiguas = (a, b) => ultima(a).cuando.localeCompare(ultima(b).cuando) || a.id.localeCompare(b.id);

// Primero lo que lleva más tiempo esperando.
export const porDecidir = (lista, id) => lista.filter((s) => pasoActual(s)?.persona === id && s.autor !== id).sort(antiguas);
// Primero lo que la persona tiene que corregir o terminar.
export const pedidasPor = (lista, id) => {
  const orden = (s) => (s.estado === 'devuelta' ? 0 : s.estado === 'borrador' ? 1 : s.estado === 'revision' ? 2 : 3);
  return lista.filter((s) => s.autor === id).sort((a, b) => orden(a) - orden(b) || recientes(a, b));
};
export const decididasPor = (lista, id) => lista
  .filter((s) => pasoActual(s)?.persona !== id && s.historial.some((h) => h.persona === id && DECISIONES.includes(h.accion)))
  .sort(recientes);

/* ---------- Vacaciones: saldo ---------- */

// Regla 9: el saldo es un dato ficticio de datos.js. Se descuentan los días
// aprobados y los que están en revisión, para no pedir dos veces los mismos.
export function saldoDisponible(lista, id, exceptoId) {
  const usados = lista
    .filter((s) => s.tipo === 'vacaciones' && s.autor === id && s.id !== exceptoId && ['aprobada', 'revision'].includes(s.estado))
    .reduce((suma, s) => suma + contarHabiles(s.datos.desde, s.datos.hasta).habiles, 0);
  return (persona(id)?.saldo || 0) - usados;
}

// No se envían vacaciones que compartan algún día con otras propias en revisión o aprobadas.
export function vacacionesCruzadas(lista, { autor, desde, hasta, id }) {
  if (!aFecha(desde) || !aFecha(hasta) || hasta < desde) return null;
  return lista
    .filter((s) => s.tipo === 'vacaciones' && s.autor === autor && s.id !== id && ['aprobada', 'revision'].includes(s.estado)
      && desde <= s.datos.hasta && hasta >= s.datos.desde)
    .sort((a, b) => a.datos.desde.localeCompare(b.datos.desde))[0] || null;
}

/* ---------- Validación ---------- */

const CAMPOS = {
  compra: ['que', 'proveedor', 'monto', 'motivo'],
  reembolso: ['fecha', 'monto', 'motivo', 'comprobante'],
  vacaciones: ['desde', 'hasta'],
};
export const camposDe = (tipo) => CAMPOS[tipo];

const FALTA = {
  que: 'Escribe qué necesitas comprar.',
  proveedor: 'Escribe el nombre del proveedor.',
  monto: 'Escribe el monto en pesos.',
  motivo: 'Explica el motivo.',
  fecha: 'Indica la fecha del gasto.',
  comprobante: 'Indica el nombre del comprobante.',
  desde: 'Indica el primer día.',
  hasta: 'Indica el último día.',
};

// "borrador" permite campos vacíos, pero no valores mal escritos.
export function validar({ tipo, autor, datos, lista = [], id, ahora, borrador = false, sinTopeDeAnios = false }) {
  const limpios = {};
  const errores = {};
  if (!tiene(TIPOS, tipo)) return { limpios, errores: { tipo: 'Elige un tipo de solicitud.' } };
  const hoy = claveDia(new Date(ahora));

  for (const campo of CAMPOS[tipo]) {
    const crudo = datos?.[campo];
    const texto = String(crudo ?? '').trim();
    if (!texto) {
      limpios[campo] = campo === 'monto' ? null : '';
      if (!borrador) errores[campo] = FALTA[campo];
    } else if (campo === 'monto') {
      limpios.monto = leerMonto(crudo);
      if (!limpios.monto) errores.monto = 'Usa un número entero mayor que cero y sin decimales, por ejemplo 850.000.';
    } else if (['fecha', 'desde', 'hasta'].includes(campo)) {
      limpios[campo] = texto;
      if (!aFecha(texto)) errores[campo] = 'Esa fecha no existe. Revísala.';
    } else {
      limpios[campo] = texto;
      if (texto.length > LARGOS[campo]) errores[campo] = `Usa ${LARGOS[campo]} caracteres o menos.`;
    }
  }

  if (limpios.fecha && !errores.fecha && limpios.fecha > hoy) errores.fecha = 'La fecha del gasto no puede ser futura.';

  if (tipo === 'vacaciones') {
    const { desde, hasta } = limpios;
    if (desde && !errores.desde && desde < hoy) errores.desde = 'El primer día no puede ser anterior a hoy.';
    if (desde && hasta && !errores.desde && !errores.hasta) {
      const cuenta = contarHabiles(desde, hasta);
      const maximo = ANIOS_CON_FERIADOS.at(-1);
      if (hasta < desde) errores.hasta = 'El último día no puede ser anterior al primero.';
      else if (!sinTopeDeAnios && +hasta.slice(0, 4) > maximo) errores.hasta = `Esta demostración tiene feriados cargados hasta ${maximo}. Elige una fecha anterior.`;
      else if (!cuenta.habiles) errores.hasta = 'En esas fechas no hay días hábiles que descontar.';
      else {
        const cruce = borrador ? null : vacacionesCruzadas(lista, { autor, desde, hasta, id });
        const saldo = saldoDisponible(lista, autor, id);
        if (cruce) errores.hasta = textoCruce(cruce);
        else if (cuenta.habiles > saldo) errores.hasta = `Pides ${dias(cuenta.habiles)} y tienes ${dias(saldo)} de saldo.`;
      }
    }
  }
  return { limpios, errores };
}

export const textoCruce = (s) => `Se cruza con tus vacaciones ${s.id} (${ESTADOS[s.estado]}), ${s.datos.desde === s.datos.hasta
  ? `del ${corta(s.datos.desde)}` : `del ${corta(s.datos.desde)} al ${corta(s.datos.hasta)}`}. Elige otras fechas.`;

export const dias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;

const revisar = (contexto) => {
  const { limpios, errores } = validar(contexto);
  const n = Object.keys(errores).length;
  return n ? falla(n === 1 ? 'Hay un dato por corregir.' : `Hay ${n} datos por corregir.`, errores) : { ok: true, limpios };
};

const leerComentario = (texto) => String(texto ?? '').trim();

/* ---------- Acciones ---------- */

// Regla 6: cada acción agrega una línea y conserva intactas las anteriores.
const anotar = (s, cambios, linea) => ({
  ...s, ...cambios,
  historial: [...s.historial, { ...linea, cuando: new Date(linea.cuando).toISOString(), comentario: linea.comentario || '' }],
});

const siguienteId = (lista) => `SOL-${lista.reduce((n, s) => Math.max(n, +s.id.slice(4)), 1000) + 1}`;

export function crear(lista, { autor, tipo, datos, enviar, comentario }, ahora, opciones = {}) {
  if (!persona(autor)?.crea) return falla('Esta persona no crea solicitudes en la demostración.');
  const r = revisar({ tipo, autor, datos, lista, ahora, borrador: !enviar, ...opciones });
  if (!r.ok) return r;
  const base = { id: siguienteId(lista), tipo, autor, estado: 'borrador', paso: null, datos: r.limpios, historial: [] };
  const linea = { persona: autor, cuando: ahora, comentario: leerComentario(comentario) };
  return {
    ok: true,
    solicitud: enviar
      ? anotar(base, { estado: 'revision', paso: 0 }, { ...linea, accion: 'enviar' })
      : anotar(base, {}, { ...linea, accion: 'guardar' }),
  };
}

const diferencias = (tipo, antes, despues) => CAMPOS[tipo]
  .filter((c) => (antes[c] ?? '') !== (despues[c] ?? ''))
  .map((c) => ({ campo: c, antes: antes[c] ?? '', despues: despues[c] ?? '' }));

// Edita un borrador (lo guarda o lo envía) o corrige una devuelta (la reenvía).
export function modificar(lista, id, { quien, datos, enviar, comentario }, ahora, opciones = {}) {
  const s = lista.find((x) => x.id === id);
  if (!s) return falla('No encontramos esa solicitud.');
  if (s.autor !== quien) return falla('Solo quien creó la solicitud puede cambiarla.');
  if (FINALES.includes(s.estado)) return falla(`La solicitud está ${ESTADOS[s.estado].toLowerCase()} y ya no cambia.`);
  if (s.estado === 'revision') return falla('Mientras está en revisión no se puede cambiar. Puedes anularla.');
  if (s.estado === 'devuelta' && !enviar) return falla('Una solicitud devuelta se corrige y se reenvía.');
  const nota = leerComentario(comentario);
  if (nota.length > LARGOS.comentario) return falla(`Usa ${LARGOS.comentario} caracteres o menos en el comentario.`);
  const r = revisar({ tipo: s.tipo, autor: s.autor, datos, lista, id, ahora, borrador: !enviar, ...opciones });
  if (!r.ok) return r;
  const linea = { persona: quien, cuando: ahora, comentario: nota };
  const cambios = diferencias(s.tipo, s.datos, r.limpios);
  if (cambios.length) linea.cambios = cambios;
  if (!enviar) return { ok: true, solicitud: anotar(s, { datos: r.limpios }, { ...linea, accion: 'editar' }) };
  // Regla 4: siempre vuelve al primer paso, con la ruta que corresponda al nuevo monto.
  const accion = s.estado === 'devuelta' ? 'corregir' : 'enviar';
  return { ok: true, solicitud: anotar(s, { datos: r.limpios, estado: 'revision', paso: 0 }, { ...linea, accion }) };
}

export function decidir(lista, id, { quien, accion, comentario }, ahora) {
  const s = lista.find((x) => x.id === id);
  if (!s) return falla('No encontramos esa solicitud.');
  if (!DECISIONES.includes(accion)) return falla('Esa decisión no existe.');
  // Regla 5
  if (FINALES.includes(s.estado)) return falla(`La solicitud está ${ESTADOS[s.estado].toLowerCase()} y ya no cambia.`);
  // Regla 1
  if (s.autor === quien) return falla('Nadie puede resolver su propia solicitud.');
  // Regla 2
  const paso = pasoActual(s);
  if (!paso) return falla('Esta solicitud no está en revisión.');
  if (paso.persona !== quien) return falla(`Ahora le corresponde decidir a ${persona(paso.persona).nombre}, ${calidadDe(paso)}.`);
  // Regla 3
  const nota = leerComentario(comentario);
  if (accion !== 'aprobar' && nota.length < COMENTARIO_MINIMO) {
    return falla(`Para ${accion} la solicitud, explica el motivo en ${COMENTARIO_MINIMO} caracteres o más.`, { comentario: true });
  }
  if (nota.length > LARGOS.comentario) return falla(`Usa ${LARGOS.comentario} caracteres o menos en el comentario.`, { comentario: true });

  const linea = { persona: quien, accion, paso: paso.id, cuando: ahora, comentario: nota };
  if (accion === 'rechazar') return { ok: true, solicitud: anotar(s, { estado: 'rechazada', paso: null }, linea) };
  if (accion === 'devolver') return { ok: true, solicitud: anotar(s, { estado: 'devuelta', paso: null }, linea) };
  const ultimo = s.paso === rutaDe(s).length - 1;
  return { ok: true, solicitud: anotar(s, ultimo ? { estado: 'aprobada', paso: null } : { paso: s.paso + 1 }, linea) };
}

export function anular(lista, id, { quien, comentario }, ahora) {
  const s = lista.find((x) => x.id === id);
  if (!s) return falla('No encontramos esa solicitud.');
  if (FINALES.includes(s.estado)) return falla(`La solicitud está ${ESTADOS[s.estado].toLowerCase()} y ya no cambia.`);
  if (s.autor !== quien) return falla('Solo quien creó la solicitud puede anularla.');
  const nota = leerComentario(comentario);
  if (nota.length > LARGOS.comentario) return falla(`Usa ${LARGOS.comentario} caracteres o menos en el comentario.`);
  return { ok: true, solicitud: anotar(s, { estado: 'anulada', paso: null }, { persona: quien, accion: 'anular', cuando: ahora, comentario: nota }) };
}

export const guardarEn = (lista, s) => (lista.some((x) => x.id === s.id) ? lista.map((x) => (x.id === s.id ? s : x)) : [...lista, s]);

/* ---------- Textos y listados ---------- */

export const pesos = (n) => `$${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`;
const corta = (clave) => clave.split('-').reverse().join('-');

export function tituloDe(s) {
  if (s.tipo === 'compra') return s.datos.que || 'Compra sin nombre';
  if (s.tipo === 'reembolso') return s.datos.motivo || 'Reembolso sin motivo';
  const { habiles } = contarHabiles(s.datos.desde, s.datos.hasta);
  return habiles ? `Vacaciones, ${dias(habiles)}` : 'Vacaciones sin fechas';
}

// Solo devuelve lo que esa persona puede ver.
export const filtrar = (lista, quien, { tipo, estado, autor } = {}) => lista
  .filter((s) => puedeVer(quien, s) && (!tipo || s.tipo === tipo) && (!estado || s.estado === estado) && (!autor || s.autor === autor))
  .sort(recientes);

// Un texto que empieza con estos signos podría ejecutarse como fórmula en Excel.
function celda(valor) {
  if (typeof valor === 'number') return String(valor);
  let t = String(valor ?? '');
  if (/^[\s\u0000-\u001f\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(t) || /^[\t\r\n]/.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
}

export function aCSV(lista) {
  const filas = lista.map((s) => {
    const paso = pasoActual(s);
    const vacaciones = s.tipo === 'vacaciones';
    return [
      s.id, TIPOS[s.tipo].nombre, tituloDe(s), persona(s.autor).nombre, ESTADOS[s.estado],
      paso ? paso.nombre : '', paso ? persona(paso.persona).nombre : '',
      vacaciones ? '' : s.datos.monto ?? '',
      vacaciones ? contarHabiles(s.datos.desde, s.datos.hasta).habiles : '',
      s.datos.proveedor || '', s.datos.motivo || '', s.datos.comprobante || '',
      vacaciones && s.datos.desde ? corta(s.datos.desde) : '', vacaciones && s.datos.hasta ? corta(s.datos.hasta) : '',
      corta(claveDia(new Date(s.historial[0].cuando))), corta(claveDia(new Date(ultima(s).cuando))), ultima(s).comentario,
    ];
  });
  const titulos = ['Número', 'Tipo', 'Solicitud', 'Pedida por', 'Estado', 'Paso actual', 'Decide', 'Monto', 'Días hábiles',
    'Proveedor', 'Motivo', 'Comprobante', 'Desde', 'Hasta', 'Creada', 'Última actividad', 'Último comentario'];
  return `\ufeff${[titulos, ...filas].map((f) => f.map(celda).join(';')).join('\r\n')}\r\n`;
}

/* ---------- Resumen ---------- */

// Considera solo solicitudes enviadas: los borradores son privados.
export function resumen(todas, ahora) {
  const lista = todas.filter(fueEnviada);
  const hoy = new Date(ahora);
  const mes = claveDia(hoy).slice(0, 7);
  const anterior = claveDia(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1, 12)).slice(0, 7);
  const porEstado = Object.fromEntries(Object.keys(ESTADOS).filter((e) => e !== 'borrador').map((e) => [e, 0]));
  const montoDe = { [mes]: 0, [anterior]: 0 };
  const cantidadDe = { [mes]: 0, [anterior]: 0 };
  const esperas = {};

  for (const s of lista) {
    porEstado[s.estado] += 1;
    if (s.estado === 'aprobada' && s.tipo !== 'vacaciones') {
      const m = claveDia(new Date(ultima(s).cuando)).slice(0, 7);
      if (m in montoDe) { montoDe[m] += s.datos.monto; cantidadDe[m] += 1; }
    }
    s.historial.forEach((h, i) => {
      if (!DECISIONES.includes(h.accion)) return;
      (esperas[h.paso] ||= []).push(new Date(h.cuando) - new Date(s.historial[i - 1].cuando));
    });
  }
  const promedio = (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
  return {
    total: lista.length,
    porEstado,
    monto: montoDe[mes], cantidad: cantidadDe[mes],
    montoAnterior: montoDe[anterior], cantidadAnterior: cantidadDe[anterior],
    respuesta: promedio(Object.values(esperas).flat()),
    decisiones: Object.values(esperas).flat().length,
    porPaso: Object.keys(PASOS).map((id) => ({ id, nombre: PASOS[id].nombre, media: promedio(esperas[id] || []), cantidad: (esperas[id] || []).length })),
    detenidas: lista.filter((s) => s.estado === 'revision').sort(antiguas).slice(0, 4),
  };
}

/* ---------- Datos iniciales ---------- */

function habilesAtras(hoy, n) {
  let d = hoy;
  while (n > 0) {
    d = sumarDias(d, -1);
    if (!motivoNoHabil(d)) n -= 1;
  }
  return d;
}

function resolverFecha(valor, hoy) {
  if (!valor || typeof valor !== 'object') return valor;
  if ('habilesAtras' in valor) return habilesAtras(hoy, valor.habilesAtras);
  const lunes = sumarDias(hoy, -((aFecha(hoy).getDay() + 6) % 7));
  return sumarDias(lunes, valor.semanas * 7 + valor.dia - 1);
}

// Reproduce las acciones en orden de fecha usando las mismas reglas de la pantalla.
export function datosIniciales(ahora, plantillas = SOLICITUDES_INICIALES) {
  const hoy = claveDia(new Date(ahora));
  const eventos = plantillas.flatMap((p, plantilla) => p.acciones.map(([n, hora, accion, comentario, cambios], orden) => {
    const cuando = aFecha(habilesAtras(hoy, n));
    const [h, m] = hora.split(':');
    cuando.setHours(+h, +m, 0, 0);
    return { plantilla, orden, cuando, accion, comentario, cambios };
  })).sort((a, b) => a.cuando - b.cuando || a.plantilla - b.plantilla || a.orden - b.orden);

  const ids = {};
  const opciones = { sinTopeDeAnios: true };
  return eventos.reduce((lista, e) => {
    const p = plantillas[e.plantilla];
    const id = ids[e.plantilla];
    const s = lista.find((x) => x.id === id);
    let r;
    if (!s) {
      const datos = Object.fromEntries(Object.entries(p.datos).map(([k, v]) => [k, resolverFecha(v, hoy)]));
      r = crear(lista, { autor: p.autor, tipo: p.tipo, datos, enviar: e.accion === 'enviar' }, e.cuando, opciones);
    } else if (e.accion === 'corregir') {
      r = modificar(lista, id, { quien: p.autor, datos: { ...s.datos, ...e.cambios }, enviar: true, comentario: e.comentario }, e.cuando, opciones);
    } else if (e.accion === 'anular') {
      r = anular(lista, id, { quien: p.autor, comentario: e.comentario }, e.cuando);
    } else {
      r = decidir(lista, id, { quien: pasoActual(s)?.persona, accion: e.accion, comentario: e.comentario }, e.cuando);
    }
    if (!r.ok) throw new Error(`Dato inicial ${e.plantilla + 1} (${e.accion}): ${r.error} ${JSON.stringify(r.errores || '')}`);
    ids[e.plantilla] = r.solicitud.id;
    return guardarEn(lista, r.solicitud);
  }, []);
}

/* ---------- Lectura de lo guardado en el navegador ---------- */

const esTexto = (v, max = 1000) => typeof v === 'string' && v.length <= max;
const ACCIONES = ['guardar', 'editar', 'enviar', 'corregir', 'aprobar', 'devolver', 'rechazar', 'anular'];

function lineaValida(h) {
  return h && persona(h.persona) && ACCIONES.includes(h.accion) && esTexto(h.comentario) && esTexto(h.cuando, 30)
    && !Number.isNaN(Date.parse(h.cuando))
    && (DECISIONES.includes(h.accion) ? tiene(PASOS, h.paso) : true)
    && (h.cambios === undefined || (Array.isArray(h.cambios) && h.cambios.every((c) => c && tiene(FALTA, c.campo)
      && [c.antes, c.despues].every((v) => esTexto(v) || typeof v === 'number'))));
}

function solicitudValida(s) {
  if (!s || typeof s !== 'object' || !/^SOL-\d{4,9}$/.test(s.id) || !tiene(TIPOS, s.tipo) || !tiene(ESTADOS, s.estado)) return false;
  if (!persona(s.autor)?.crea || !s.datos || typeof s.datos !== 'object') return false;
  if (!Array.isArray(s.historial) || !s.historial.length || !s.historial.every(lineaValida)) return false;
  if (!['guardar', 'enviar'].includes(s.historial[0].accion)) return false;
  const completa = s.historial.some((h) => ENVIOS.includes(h.accion));
  if (!completa && !['borrador', 'anulada'].includes(s.estado)) return false;
  for (const c of CAMPOS[s.tipo]) {
    const v = s.datos[c];
    if (c === 'monto') { if (!(leerMonto(v) === v && v) && (completa || v !== null)) return false; }
    else if (!esTexto(v) || (completa && !v)) return false;
    else if (['fecha', 'desde', 'hasta'].includes(c) && v && !aFecha(v)) return false;
  }
  if (s.estado === 'revision') return Number.isInteger(s.paso) && s.paso >= 0 && s.paso < rutaDe(s).length;
  return s.paso === null;
}

// Devuelve null si lo guardado está dañado o es de otra versión.
export function leerGuardado(texto) {
  try {
    const g = JSON.parse(texto);
    if (!g || g.version !== VERSION || !persona(g.persona)) return null;
    if (g.solicitudes !== null) {
      if (!Array.isArray(g.solicitudes) || !g.solicitudes.every(solicitudValida)) return null;
      if (new Set(g.solicitudes.map((s) => s.id)).size !== g.solicitudes.length) return null;
    }
    return { persona: g.persona, solicitudes: g.solicitudes, presentada: g.presentada === true };
  } catch {
    return null;
  }
}
